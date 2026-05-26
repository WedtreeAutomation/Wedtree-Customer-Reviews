from flask import Flask, request, jsonify, make_response
from flask_cors import CORS
from mssql_python import connect
import os
from firebase_functions import https_fn
import firebase_admin
from firebase_admin import initialize_app
initialize_app()
from dotenv import load_dotenv
import logging
from urllib.parse import unquote
import datetime
import requests
from datetime import datetime, timedelta
from collections import defaultdict
import time
import threading
from dbutils.pooled_db import PooledDB

load_dotenv()
app = Flask(__name__)

CORS(
    app,
    resources={r"/api/*": {"origins": [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5000",
        "https://wedtree-customer-review.web.app",
        "https://wedtree-customer-review.firebaseapp.com",
    ]}},
    supports_credentials=True
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ==================== IN-MEMORY CACHE ====================
class SimpleCache:
    def __init__(self):
        self._store = {}
        self._lock = threading.Lock()

    def get(self, key):
        with self._lock:
            entry = self._store.get(key)
            if entry and time.time() < entry["exp"]:
                return entry["val"]
            if entry:
                del self._store[key]
        return None

    def set(self, key, value, ttl=300):
        with self._lock:
            self._store[key] = {"val": value, "exp": time.time() + ttl}

    def delete(self, key):
        with self._lock:
            self._store.pop(key, None)

    def delete_prefix(self, prefix):
        with self._lock:
            keys = [k for k in self._store if k.startswith(prefix)]
            for k in keys:
                del self._store[k]

cache = SimpleCache()

# Cache TTLs
USER_CACHE_TTL   = 600   # 10 min
ANALYTICS_TTL    = 300   # 5 min
GOOGLE_TTL       = 600   # 10 min
MONTHLY_TTL      = 300   # 5 min
LOCATIONS_TTL    = 3600  # 1 hour


# ==================== DB CONNECTION POOLING ====================

def _build_conn_str():
    return (
        f"Server={os.getenv('SQL_ENDPOINT')};"
        f"Database={os.getenv('DATABASE')};"
        f"Encrypt=yes;"
        f"TrustServerCertificate=no;"
        f"Authentication=ActiveDirectoryServicePrincipal;"
        f"UID={os.getenv('CLIENT_ID')};"
        f"PWD={os.getenv('CLIENT_SECRET')}"
    )

# 🚀 FIX: Wrapper function to safely pass connection arguments to the pool
def _create_conn():
    return connect(_build_conn_str())

# Global pool instance
_db_pool = None
_pool_lock = threading.Lock()

def get_fabric_connection():
    """Return a connection from the pool, initializing the pool if necessary."""
    global _db_pool
    
    if _db_pool is None:
        with _pool_lock:
            # Double-check locking pattern to prevent multiple pool initializations
            if _db_pool is None:
                try:
                    _db_pool = PooledDB(
                        creator=_create_conn,   # 🚀 Use the wrapper function here
                        maxconnections=20,      # Max simultaneous connections
                        mincached=2,            # Keep at least 2 connections ready at all times
                        blocking=True,          # If all 20 are busy, wait instead of failing
                        ping=1                  # Auto-ping (SELECT 1) before handing out the connection
                    )
                    logger.info("Enterprise DB Connection Pool initialized")
                except Exception as e:
                    logger.error(f"Failed to initialize DB Pool: {e}")
                    raise
                
    # Return a live, verified connection from the pool
    return _db_pool.connection()

# ==================== SHOPIFY CLIENT ====================

class ShopifyClient:
    def __init__(self):
        self.store_name   = os.getenv("SHOPIFY_STORE_NAME")
        self.access_token = os.getenv("SHOPIFY_ACCESS_TOKEN")
        self.api_version  = os.getenv("SHOPIFY_API_VERSION", "2025-04")

        if not self.store_name or not self.access_token:
            logger.warning("⚠️ Shopify credentials not configured")

        self.graphql_url = (
            f"https://{self.store_name}.myshopify.com"
            f"/admin/api/{self.api_version}/graphql.json"
        )

    def _headers(self):
        return {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": self.access_token,
        }

    def execute_graphql(self, query, variables=None):
        try:
            resp = requests.post(
                self.graphql_url,
                headers=self._headers(),
                json={"query": query, "variables": variables or {}},
                timeout=15,
            )
            if resp.status_code == 200:
                result = resp.json()
                if "errors" in result:
                    logger.error(f"Shopify GraphQL errors: {result['errors']}")
                    return {"error": result["errors"]}
                return result.get("data", {})
            logger.error(f"Shopify API {resp.status_code}: {resp.text[:200]}")
            return {"error": f"Request failed: {resp.status_code}"}
        except Exception as e:
            logger.error(f"Shopify execution error: {e}")
            return {"error": str(e)}

    def _safe_money(self, node, field):
        s = (node.get(field) or {}).get("shopMoney") or {}
        return float(s.get("amount", 0)), s.get("currencyCode", "INR")

    def get_all_locations(self):
        """Fetch all store locations from Shopify"""
        cache_key = "shopify:all_locations"
        cached = cache.get(cache_key)
        if cached:
            return cached

        query = """
        query GetLocations {
            locations(first: 50) {
                edges {
                    node {
                        id
                        name
                        address {
                            address1
                            city
                            province
                            country
                            zip
                        }
                    }
                }
            }
        }
        """
        result = self.execute_graphql(query)
        if not result or "error" in result:
            logger.error(f"Failed to fetch locations: {result.get('error')}")
            return []

        locations = []
        for edge in result.get("locations", {}).get("edges", []):
            node = edge["node"]
            locations.append({
                "id": node["id"].split("/")[-1],
                "name": node["name"],
                "address": node.get("address", {})
            })
        
        cache.set(cache_key, locations, ttl=LOCATIONS_TTL)
        logger.info(f"Fetched {len(locations)} locations from Shopify")
        return locations

    def get_order_with_location(self, order_name: str, admin_store: str = None):
        """
        Fetch order details AND its assigned location.
        Validates that the order belongs to the admin's store.
        Returns None if order not found or location mismatch.
        """
        clean = order_name.lstrip("#")
        
        # Query that includes fulfillment order location info
        query = """
        query GetOrderWithLocation($query: String!, $first: Int!) {
            orders(first: $first, query: $query) {
                edges {
                    node {
                        id
                        name
                        createdAt
                        totalPriceSet { shopMoney { amount currencyCode } }
                        subtotalPriceSet { shopMoney { amount currencyCode } }
                        totalTaxSet { shopMoney { amount currencyCode } }
                        shippingAddress { 
                            firstName lastName phone address1 address2 
                            city province country zip 
                        }
                        customer { 
                            id firstName lastName email phone displayName 
                        }
                        lineItems(first: 10) { 
                            edges { 
                                node { title quantity } 
                            } 
                        }
                        fulfillmentOrders(first: 5) {
                            edges {
                                node {
                                    assignedLocation {
                                        location {
                                            id
                                            name
                                            address {
                                                address1
                                                city
                                                country
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        """
        
        # Try to find by order name first
        result = self.execute_graphql(query, {"query": f"name:{clean}", "first": 1})
        
        if not result or "error" in result:
            return None
        
        edges = result.get("orders", {}).get("edges", [])
        if not edges:
            # Try by phone number
            digits = "".join(filter(str.isdigit, clean))
            if len(digits) >= 10:
                return self.get_order_by_phone_with_location(digits, admin_store)
            return None
        
        node = edges[0].get("node")
        if not node:
            return None
        
        # Extract location from fulfillment orders
        order_location = self._extract_order_location(node)
        
        # Validate location against admin's store
        if admin_store and order_location:
            if not self._location_matches_store(order_location, admin_store):
                logger.warning(f"Order {order_name} belongs to {order_location}, but admin is from {admin_store}")
                return {"error": "order_wrong_location", "order_location": order_location}
        
        return self._build_order_response(node, order_location)

    def get_order_by_phone_with_location(self, phone: str, admin_store: str = None):
        """Fetch recent order by phone with location validation"""
        clean_phone = "".join(filter(str.isdigit, phone))
        
        query = """
        query GetCustomerOrdersWithLocation($query: String!) {
            customers(first: 1, query: $query) {
                edges {
                    node {
                        id firstName lastName email phone displayName
                        orders(first: 5, sortKey: CREATED_AT, reverse: true) {
                            edges {
                                node {
                                    id name createdAt
                                    totalPriceSet { shopMoney { amount currencyCode } }
                                    subtotalPriceSet { shopMoney { amount currencyCode } }
                                    totalTaxSet { shopMoney { amount currencyCode } }
                                    shippingAddress { 
                                        firstName lastName phone address1 address2 
                                        city province country zip 
                                    }
                                    fulfillmentOrders(first: 5) {
                                        edges {
                                            node {
                                                assignedLocation {
                                                    location {
                                                        id
                                                        name
                                                        address {
                                                            address1
                                                            city
                                                            country
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        """
        
        result = self.execute_graphql(query, {"query": f"phone:{clean_phone}"})
        if not result or "error" in result:
            return None
        
        customers = result.get("customers", {}).get("edges", [])
        if not customers:
            return None
        
        cnode = customers[0]["node"]
        orders = cnode.get("orders", {}).get("edges", [])
        if not orders:
            return None
        
        # Find first order that matches admin's store (if specified)
        for order_edge in orders:
            onode = order_edge["node"]
            order_location = self._extract_order_location(onode)
            
            if admin_store and order_location:
                if self._location_matches_store(order_location, admin_store):
                    return self._build_order_response(onode, order_location, cnode)
            elif not admin_store:
                return self._build_order_response(onode, order_location, cnode)
        
        # If we get here, no matching location found
        if admin_store:
            return {"error": "no_order_for_store", "message": f"No orders found for store: {admin_store}"}
        
        return None

    def _extract_order_location(self, order_node):
        """Extract location name from fulfillment orders"""
        fulfillment_orders = order_node.get("fulfillmentOrders", {}).get("edges", [])
        if not fulfillment_orders:
            return None
        
        for fo_edge in fulfillment_orders:
            assigned_loc = fo_edge["node"].get("assignedLocation")
            if assigned_loc and assigned_loc.get("location"):
                location = assigned_loc["location"]
                return location.get("name")
        return None

    def _location_matches_store(self, order_location: str, admin_store: str) -> bool:
        """
        Check if order location matches admin's store.
        Handles various name formats (e.g., "Wedtree RS Puram - Coimbatore" vs "Wedtree Coimbatore")
        """
        if not order_location or not admin_store:
            return False
        
        # Normalize both strings for comparison
        def normalize(loc):
            loc = loc.lower().strip()
            # Remove common prefixes and suffixes
            loc = loc.replace("wedtree", "").replace("-", "").replace("_", "").strip()
            # Remove location suffixes like "- Coimbatore"
            if " - " in loc:
                loc = loc.split(" - ")[0]
            return loc
        
        order_norm = normalize(order_location)
        admin_norm = normalize(admin_store)
        
        # Direct match
        if order_norm == admin_norm:
            return True
        
        # Check if admin store name is contained in order location
        if admin_norm in order_norm or order_norm in admin_norm:
            return True
        
        return False

    def _build_order_response(self, order_node, order_location=None, customer_node=None):
        """Build standardized order response"""
        customer = customer_node or order_node.get("customer") or {}
        addr = order_node.get("shippingAddress") or {}
        
        total, currency = self._safe_money(order_node, "totalPriceSet")
        subtotal, _ = self._safe_money(order_node, "subtotalPriceSet")
        tax, _ = self._safe_money(order_node, "totalTaxSet")
        
        phone = addr.get("phone") or customer.get("phone")
        name = customer.get("displayName") or (
            f"{customer.get('firstName','')} {customer.get('lastName','')}".strip()
            or "Guest Customer"
        )
        
        return {
            "order": {
                "id": (order_node.get("id") or "").split("/")[-1],
                "name": order_node.get("name"),
                "created_at": order_node.get("createdAt"),
                "amount_total": total,
                "subtotal_price": subtotal,
                "total_tax": tax,
                "currency": currency,
                "location": order_location,
            },
            "customer": {
                "id": (customer.get("id") or "").split("/")[-1],
                "name": name,
                "first_name": customer.get("firstName"),
                "last_name": customer.get("lastName"),
                "email": customer.get("email"),
                "phone": phone,
            },
            "shipping_address": {k: addr.get(k) for k in (
                "firstName", "lastName", "phone", "address1", "address2",
                "city", "province", "country", "zip"
            )} if addr else None,
        }

    def get_order_details(self, order_name: str, store_name: str = None):
        """Main entry point for order lookup with location validation"""
        try:
            return self.get_order_with_location(order_name, store_name)
        except Exception as e:
            logger.error(f"❌ Shopify order lookup failed: {e}")
            return None

    def get_order_by_name(self, order_name: str):
        """Legacy method - kept for backward compatibility"""
        clean = order_name.lstrip("#")
        query = """
        query GetOrder($query: String!) {
            orders(first: 1, query: $query) {
                edges { node {
                    id name createdAt
                    totalPriceSet    { shopMoney { amount currencyCode } }
                    subtotalPriceSet { shopMoney { amount currencyCode } }
                    totalTaxSet      { shopMoney { amount currencyCode } }
                    shippingAddress { firstName lastName phone address1 address2 city province country zip }
                    customer { id firstName lastName email phone displayName }
                    lineItems(first: 10) { edges { node { title quantity } } }
                } }
            }
        }
        """
        result = self.execute_graphql(query, {"query": f"name:{clean}"})
        if not result or "error" in result:
            return None
        edges = result.get("orders", {}).get("edges", [])
        if not edges:
            return None
        node = edges[0].get("node")
        if not node:
            return None

        customer = node.get("customer") or {}
        addr = node.get("shippingAddress") or {}
        total, currency = self._safe_money(node, "totalPriceSet")
        subtotal, _ = self._safe_money(node, "subtotalPriceSet")
        tax, _ = self._safe_money(node, "totalTaxSet")

        phone = addr.get("phone") or customer.get("phone")
        name = customer.get("displayName") or (
            f"{customer.get('firstName','')} {customer.get('lastName','')}".strip()
            or "Guest Customer"
        )
        return {
            "order": {
                "id": (node.get("id") or "").split("/")[-1],
                "name": node.get("name", order_name),
                "created_at": node.get("createdAt"),
                "amount_total": total, "subtotal_price": subtotal,
                "total_tax": tax, "currency": currency,
            },
            "customer": {
                "id": (customer.get("id") or "").split("/")[-1],
                "name": name,
                "first_name": customer.get("firstName"),
                "last_name": customer.get("lastName"),
                "email": customer.get("email"),
                "phone": phone,
            },
            "shipping_address": {k: addr.get(k) for k in (
                "firstName", "lastName", "phone", "address1", "address2",
                "city", "province", "country", "zip"
            )} if addr else None,
        }

    def get_order_by_phone(self, phone: str):
        """Legacy method - kept for backward compatibility"""
        clean_phone = "".join(filter(str.isdigit, phone))
        query = """
        query GetCustomerByPhone($query: String!) {
            customers(first: 1, query: $query) {
                edges { node {
                    id firstName lastName email phone displayName
                    orders(first: 5, sortKey: CREATED_AT, reverse: true) {
                        edges { node {
                            id name createdAt
                            totalPriceSet    { shopMoney { amount currencyCode } }
                            subtotalPriceSet { shopMoney { amount currencyCode } }
                            totalTaxSet      { shopMoney { amount currencyCode } }
                            shippingAddress { firstName lastName phone address1 address2 city province country zip }
                        } }
                    }
                } }
            }
        }
        """
        result = self.execute_graphql(query, {"query": f"phone:{clean_phone}"})
        if not result or "error" in result:
            return None
        customers = result.get("customers", {}).get("edges", [])
        if not customers:
            return None
        cnode = customers[0]["node"]
        orders = cnode.get("orders", {}).get("edges", [])
        if not orders:
            return None
        onode = orders[0]["node"]
        addr = onode.get("shippingAddress") or {}
        total, currency = self._safe_money(onode, "totalPriceSet")
        subtotal, _ = self._safe_money(onode, "subtotalPriceSet")
        tax, _ = self._safe_money(onode, "totalTaxSet")

        return {
            "order": {
                "id": onode["id"].split("/")[-1],
                "name": onode["name"],
                "created_at": onode["createdAt"],
                "amount_total": total, "subtotal_price": subtotal,
                "total_tax": tax, "currency": currency,
            },
            "customer": {
                "id": cnode["id"].split("/")[-1],
                "name": cnode.get("displayName"),
                "first_name": cnode.get("firstName"),
                "last_name": cnode.get("lastName"),
                "email": cnode.get("email"),
                "phone": cnode.get("phone") or clean_phone,
            },
            "shipping_address": {k: addr.get(k) for k in (
                "firstName", "lastName", "phone", "address1", "address2",
                "city", "province", "country", "zip"
            )} if addr else None,
        }

    def get_monthly_order_counts(self, start_date_str, end_date_str, store_names=None):
        """Fetch order COUNTS per month using ordersCount — lightweight"""
        cache_key = f"shopify:monthly:{start_date_str[:7]}:{end_date_str[:7]}"
        cached = cache.get(cache_key)
        if cached is not None:
            logger.info(f"✅ Shopify monthly counts from cache")
            return cached

        try:
            start_dt = datetime.strptime(start_date_str, "%Y-%m-%d %H:%M:%S")
            end_dt = datetime.strptime(end_date_str, "%Y-%m-%d %H:%M:%S")

            count_query = """
            query GetOrderCount($q: String!) {
                ordersCount(query: $q) { count }
            }
            """

            monthly_counts = {}
            cur = start_dt.replace(day=1)

            while cur <= end_dt:
                if cur.month == 12:
                    next_m = cur.replace(year=cur.year + 1, month=1)
                else:
                    next_m = cur.replace(month=cur.month + 1)

                month_start = cur.strftime("%Y-%m-%dT00:00:00Z")
                month_end = (next_m - timedelta(seconds=1)).strftime("%Y-%m-%dT23:59:59Z")
                search_q = f"created_at:>={month_start} AND created_at:<={month_end}"

                result = self.execute_graphql(count_query, {"q": search_q})
                month_key = cur.strftime("%Y-%m")

                if result and "error" not in result:
                    count = result.get("ordersCount", {}).get("count", 0)
                    monthly_counts[month_key] = count
                    logger.info(f"📊 Shopify {cur.strftime('%b %Y')}: {count} orders")
                else:
                    monthly_counts[month_key] = 0
                    logger.warning(f"⚠️ Shopify count failed for {month_key}")

                cur = next_m

            cache.set(cache_key, monthly_counts, ttl=MONTHLY_TTL)
            logger.info(f"✅ Shopify monthly counts done: {monthly_counts}")
            return monthly_counts

        except Exception as e:
            logger.error(f"❌ Shopify monthly counts failed: {e}")
            return {}


# ==================== GRAPHQL / FABRIC REPORTS SERVICE ====================

class GraphQLService:
    def __init__(self):
        self.tenant_id = os.getenv("TENANT_ID")
        self.client_id = os.getenv("CLIENT_ID")
        self.client_secret = os.getenv("CLIENT_SECRET")
        self.graphql_endpoint = os.getenv(
            "GRAPHQL_ENDPOINT",
            "https://8209ce0486a9483da7805d853fc0e023.z82.graphql.fabric.microsoft.com"
            "/v1/workspaces/8209ce04-86a9-483d-a780-5d853fc0e023"
            "/graphqlapis/c0f49c90-de81-436c-bb6a-8b9e012ca1eb/graphql",
        )
        self.access_token = None
        self.token_expiry = None

    def get_access_token(self):
        if self.access_token and self.token_expiry and datetime.now() < self.token_expiry:
            return self.access_token
        try:
            resp = requests.post(
                f"https://login.microsoftonline.com/{self.tenant_id}/oauth2/v2.0/token",
                data={
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                    "scope": "https://analysis.windows.net/powerbi/api/.default",
                    "grant_type": "client_credentials",
                },
                timeout=10,
            )
            if resp.status_code == 200:
                data = resp.json()
                self.access_token = data["access_token"]
                self.token_expiry = datetime.now() + timedelta(seconds=data["expires_in"] - 300)
                return self.access_token
            logger.error(f"❌ Token fetch failed: {resp.status_code}")
            return None
        except Exception as e:
            logger.error(f"❌ Token error: {e}")
            return None

    def execute_query(self, query, variables=None):
        token = self.get_access_token()
        if not token:
            return {"error": "Failed to authenticate"}
        try:
            resp = requests.post(
                self.graphql_endpoint,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
                json={"query": query, "variables": variables or {}},
                timeout=20,
            )
            if resp.status_code == 200:
                result = resp.json()
                if "errors" in result:
                    return {"error": result["errors"]}
                return result.get("data", {})
            return {"error": f"Request failed: {resp.status_code}"}
        except Exception as e:
            return {"error": str(e)}

    def get_google_reviews(self):
        query = "query { executesp_readReviews { rating store_location } }"
        result = self.execute_query(query)
        if "error" in result:
            logger.error(f"Google reviews GraphQL error: {result['error']}")
            return []

        rating_map = {
            "FIVE": 5, "FOUR": 4, "THREE": 3, "TWO": 2, "ONE": 1,
            "5": 5, "4": 4, "3": 3, "2": 2, "1": 1,
        }
        wedtree_map = {
            "Wedtree Coimbatore": "Wedtree RS Puram - Coimbatore",
            "Wedtree - HSR Layout": "Wedtree HSR Layout",
            "Wedtree - Banjara Hills": "Wedtree Banjara Hills - Hyderabad",
            "Wedtree Jayanagar": "Wedtree Jayanagar - Bengaluru",
            "Wedtree": "Wedtree T Nagar - Chennai",
            "Wedtree HSR": "Wedtree HSR Layout",
            "Wedtree - Coimbatore": "Wedtree RS Puram - Coimbatore",
            "Wedtree RS Puram": "Wedtree RS Puram - Coimbatore",
            "Wedtree T Nagar": "Wedtree T Nagar - Chennai",
            "Wedtree - T Nagar": "Wedtree T Nagar - Chennai",
            "Wedtree - Olympia Tech Park": "Wedtree - Olympia Tech Park",
            "Wedtree Olympia Tech Park": "Wedtree - Olympia Tech Park",
        }
        reviews = result.get("executesp_readReviews", [])
        processed, skipped = [], 0

        for r in reviews:
            raw_rating = r.get("rating")
            if isinstance(raw_rating, str):
                r["rating"] = rating_map.get(raw_rating.upper())
            if r.get("rating") is None:
                continue

            loc = r.get("store_location", "")
            if not any(kw in loc.lower() for kw in ("wedtree", "wed tree")):
                skipped += 1
                continue

            mapped = wedtree_map.get(loc)
            if not mapped:
                for k, v in wedtree_map.items():
                    if k.lower() in loc.lower() or loc.lower() in k.lower():
                        mapped = v
                        break
            r["store_location"] = mapped or loc
            processed.append(r)

        logger.info(f"✅ {len(processed)} Wedtree reviews kept, {skipped} skipped")
        return processed


# ==================== LAZY SINGLETONS ====================

_shopify_client = None
_graphql_service = None

def get_shopify_client():
    global _shopify_client
    if _shopify_client is None:
        _shopify_client = ShopifyClient()
    return _shopify_client

def get_graphql_service():
    global _graphql_service
    if _graphql_service is None:
        _graphql_service = GraphQLService()
    return _graphql_service


# ==================== ROUTES ====================

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "OK", "database": os.getenv("DATABASE"), "backend": "Flask + Fabric"})

# ------------------------------------------------------------------ LOGIN ---

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()
    if not data.get("email") and not data.get("phone"):
        return jsonify({"error": "Email or phone required"}), 400

    email = data.get("email", "").lower().strip()
    phone = "".join(filter(str.isdigit, data.get("phone", "")))

    cache_key = f"user:{email}:{phone}"
    cached_user = cache.get(cache_key)
    if cached_user:
        logger.info(f"✅ Login cache hit for {email}")
        resp = make_response(jsonify(cached_user["payload"]))
        resp.set_cookie(
            "user_id", str(cached_user["user_id"]),
            max_age=24*60*60, httponly=True, samesite="None", secure=True,
        )
        return resp

    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")

        if email and phone:
            cursor.execute(
                f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                f"FROM [{schema}].[Wedtree_Users] "
                f"WHERE LOWER(useremail)=? AND userphone=? AND userrole !='Inactive'",
                (email, phone),
            )
        elif email:
            cursor.execute(
                f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                f"FROM [{schema}].[Wedtree_Users] "
                f"WHERE LOWER(useremail)=? AND userrole !='Inactive'",
                (email,),
            )
        else:
            cursor.execute(
                f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                f"FROM [{schema}].[Wedtree_Users] "
                f"WHERE userphone=? AND userrole !='Inactive'",
                (phone,),
            )

        user = cursor.fetchone()
        cursor.close()

        if not user:
            return jsonify({"error": "Invalid credentials"}), 401

        payload = {
            "user_id": user.user_id,
            "username": user.username,
            "useremail": user.useremail,
            "userphone": user.userphone,
            "userrole": user.userrole,
            "store": user.store,
            "GoogleReviewLink": user.GoogleReviewLink or None,
        }

        cache.set(cache_key, {"payload": payload, "user_id": user.user_id}, ttl=USER_CACHE_TTL)
        logger.info(f"✅ {user.username} ({user.userrole}) logged in from {user.store}")

        resp = make_response(jsonify(payload))
        resp.set_cookie(
            "user_id", str(user.user_id),
            max_age=24*60*60, httponly=True, samesite="None", secure=True,
        )
        return resp

    except Exception as e:
        logger.error(f"❌ Login error: {e}")
        global _db_conn
        _db_conn = None
        try:
            conn = get_fabric_connection()
            cursor = conn.cursor()
            schema = os.getenv("SCHEMA", "dbo")
            if email and phone:
                cursor.execute(
                    f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                    f"FROM [{schema}].[Wedtree_Users] "
                    f"WHERE LOWER(useremail)=? AND userphone=? AND userrole !='Inactive'",
                    (email, phone),
                )
            elif email:
                cursor.execute(
                    f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                    f"FROM [{schema}].[Wedtree_Users] "
                    f"WHERE LOWER(useremail)=? AND userrole !='Inactive'",
                    (email,),
                )
            else:
                cursor.execute(
                    f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
                    f"FROM [{schema}].[Wedtree_Users] "
                    f"WHERE userphone=? AND userrole !='Inactive'",
                    (phone,),
                )
            user = cursor.fetchone()
            cursor.close()
            if not user:
                return jsonify({"error": "Invalid credentials"}), 401
            payload = {
                "user_id": user.user_id, "username": user.username,
                "useremail": user.useremail, "userphone": user.userphone,
                "userrole": user.userrole, "store": user.store,
                "GoogleReviewLink": user.GoogleReviewLink or None,
            }
            cache.set(cache_key, {"payload": payload, "user_id": user.user_id}, ttl=USER_CACHE_TTL)
            resp = make_response(jsonify(payload))
            resp.set_cookie(
                "user_id", str(user.user_id),
                max_age=24*60*60, httponly=True, samesite="None", secure=True,
            )
            return resp
        except Exception as e2:
            logger.error(f"❌ Login retry failed: {e2}")
            return jsonify({"error": "Login failed. Please try again."}), 500


@app.route("/api/shopify/order/<path:order_name>", methods=["GET"])
def get_shopify_order(order_name):
    try:
        user_id = request.cookies.get("user_id") or request.headers.get("X-User-Id")
        if not user_id:
            return jsonify({"error": "Please login first"}), 401

        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT store FROM [{schema}].[Wedtree_Users] WHERE user_id=? AND userrole!='Inactive'",
            (user_id,),
        )
        user = cursor.fetchone()
        cursor.close()
        if not user:
            return jsonify({"error": "User not found"}), 401

        order_data = get_shopify_client().get_order_details(unquote(order_name), user.store)
        
        if not order_data:
            return jsonify({"error": f"Order not found for {user.store}"}), 404
        
        # Check for location mismatch error
        if isinstance(order_data, dict) and order_data.get("error") == "order_wrong_location":
            return jsonify({
                "error": "order_wrong_location",
                "message": f"This order belongs to {order_data.get('order_location')}, not {user.store}",
                "order_location": order_data.get("order_location")
            }), 403
        
        return jsonify(order_data)
        
    except Exception as e:
        logger.error(f"❌ Shopify error: {e}")
        return jsonify({"error": "Shopify service unavailable"}), 500


@app.route("/api/shopify/locations", methods=["GET"])
def get_shopify_locations():
    """Get all store locations for dropdown in store management"""
    try:
        user_id = request.cookies.get("user_id") or request.headers.get("X-User-Id")
        if not user_id:
            return jsonify({"error": "Unauthorized"}), 401

        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT userrole FROM [{schema}].[Wedtree_Users] WHERE user_id=? AND userrole='Super Admin'",
            (user_id,),
        )
        is_super_admin = cursor.fetchone() is not None
        cursor.close()

        if not is_super_admin:
            return jsonify({"error": "Only Super Admin can access locations"}), 403

        locations = get_shopify_client().get_all_locations()
        return jsonify(locations)
        
    except Exception as e:
        logger.error(f"❌ Locations fetch error: {e}")
        return jsonify({"error": str(e)}), 500


# --------------------------------------------------------- QUESTIONNAIRE ----

@app.route("/api/questionnaire", methods=["GET"])
def get_questionnaire():
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT ques_no, question, answertype, is_active, store_tags, customer_type "
            f"FROM [{schema}].[Wedtree_Questionnaire] ORDER BY ques_no"
        )
        rows = cursor.fetchall()
        cursor.close()
        return jsonify([{
            "ques_no": r.ques_no,
            "question": r.question,
            "answertype": r.answertype,
            "is_active": bool(r.is_active),
            "store_tags": r.store_tags if hasattr(r, "store_tags") else None,
            "customer_type": (r.customer_type if hasattr(r, "customer_type") and r.customer_type else "all"),
        } for r in rows])
    except Exception as e:
        logger.error(f"❌ Questionnaire error: {e}")
        return jsonify({"error": "Failed to fetch questions"}), 500


@app.route("/api/questionnaire/active", methods=["GET"])
def get_active_questionnaire():
    try:
        store_name = request.args.get("store")
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT ques_no, question, answertype, is_active, store_tags, customer_type "
            f"FROM [{schema}].[Wedtree_Questionnaire] WHERE is_active=1 ORDER BY ques_no"
        )
        rows = cursor.fetchall()
        cursor.close()
        out = []
        for r in rows:
            tags = r.store_tags if hasattr(r, "store_tags") else None
            if store_name and tags and tags.lower() != "overall":
                if store_name.lower() not in [t.strip().lower() for t in tags.split(",")]:
                    continue
            out.append({
                "ques_no": r.ques_no,
                "question": r.question,
                "answertype": r.answertype,
                "is_active": bool(r.is_active),
                "store_tags": tags,
                "customer_type": (r.customer_type if hasattr(r, "customer_type") and r.customer_type else "all"),
            })
        return jsonify(out)
    except Exception as e:
        logger.error(f"❌ Questionnaire error: {e}")
        return jsonify({"error": "Failed to fetch questions"}), 500


@app.route("/api/questionnaire/<int:ques_no>", methods=["PUT"])
def update_questionnaire(ques_no):
    data = request.get_json()
    try:
        ct = data.get("customer_type", "all")
        if ct not in ("all", "new", "existing"):
            ct = "all"
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_Questionnaire] "
            f"SET question=?, answertype=?, is_active=?, store_tags=?, customer_type=? "
            f"WHERE ques_no=?",
            (data["question"], data["answertype"], data.get("is_active", 1),
             data.get("store_tags"), ct, ques_no),
        )
        conn.commit()
        cursor.close()
        return jsonify({"success": True})
    except Exception as e:
        logger.error(f"❌ Update questionnaire error: {e}")
        return jsonify({"error": "Update failed"}), 500


@app.route("/api/questionnaire/<int:ques_no>/toggle", methods=["PATCH"])
def toggle_question_status(ques_no):
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_Questionnaire] "
            f"SET is_active=CASE WHEN is_active=1 THEN 0 ELSE 1 END WHERE ques_no=?",
            (ques_no,),
        )
        conn.commit()
        cursor.close()
        return jsonify({"success": True})
    except Exception as e:
        logger.error(f"❌ Toggle error: {e}")
        return jsonify({"error": "Toggle failed"}), 500


@app.route("/api/questionnaire", methods=["POST"])
def add_questionnaire():
    data = request.get_json()
    try:
        ct = data.get("customer_type", "all")
        if ct not in ("all", "new", "existing"):
            ct = "all"
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(f"SELECT ISNULL(MAX(ques_no),0)+1 FROM [{schema}].[Wedtree_Questionnaire]")
        next_no = cursor.fetchone()[0]
        cursor.execute(
            f"INSERT INTO [{schema}].[Wedtree_Questionnaire] "
            f"(ques_no, question, answertype, is_active, store_tags, customer_type) "
            f"VALUES (?,?,?,1,?,?)",
            (next_no, data["question"], data["answertype"], data.get("store_tags"), ct),
        )
        conn.commit()
        cursor.close()
        return jsonify({"ques_no": next_no, "success": True})
    except Exception as e:
        logger.error(f"❌ Add questionnaire error: {e}")
        return jsonify({"error": "Add failed"}), 500


@app.route("/api/questionnaire/<int:ques_no>", methods=["DELETE"])
def delete_questionnaire(ques_no):
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT ques_no FROM [{schema}].[Wedtree_Questionnaire] WHERE ques_no=?", (ques_no,)
        )
        if not cursor.fetchone():
            cursor.close()
            return jsonify({"error": f"Question {ques_no} not found"}), 404
        cursor.execute(
            f"DELETE FROM [{schema}].[Wedtree_Questionnaire] WHERE ques_no=?", (ques_no,)
        )
        conn.commit()
        cursor.close()
        return jsonify({"success": True})
    except Exception as e:
        logger.error(f"❌ Delete questionnaire error: {e}")
        return jsonify({"error": "Delete failed", "details": str(e)}), 500


# --------------------------------------------------------- STORE ADMINS -----

@app.route("/api/store-admins", methods=["GET"])
def get_store_admins():
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
            f"FROM [{schema}].[Wedtree_Users] WHERE userrole='Admin' ORDER BY store, username"
        )
        users = [{
            "user_id": r.user_id, "username": r.username,
            "useremail": r.useremail, "userphone": r.userphone,
            "userrole": r.userrole, "store": r.store,
            "GoogleReviewLink": r.GoogleReviewLink or None,
        } for r in cursor.fetchall()]
        cursor.close()
        return jsonify(users)
    except Exception as e:
        logger.error(f"❌ Store admins error: {e}")
        return jsonify({"error": "Failed to fetch store admins"}), 500


@app.route("/api/store-admins", methods=["POST"])
def add_store_admin():
    data = request.get_json()
    try:
        user_id = data.get("user_id")
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        if user_id:
            cursor.execute(f"SELECT COUNT(*) FROM [{schema}].[Wedtree_Users] WHERE user_id=?", (user_id,))
            if cursor.fetchone()[0] > 0:
                return jsonify({"error": f"user_id '{user_id}' already exists"}), 400
        cursor.execute(
            f"INSERT INTO [{schema}].[Wedtree_Users] "
            f"(user_id, username, useremail, userphone, userrole, store, GoogleReviewLink) "
            f"VALUES (?,?,?,?,'Admin',?,?)",
            (user_id, data["username"], data["useremail"],
             data.get("userphone") or None, data["store"], data.get("GoogleReviewLink") or None),
        )
        conn.commit()
        cursor.close()
        cache.delete_prefix("user:")
        return jsonify({"user_id": user_id, "success": "true"})
    except KeyError as e:
        return jsonify({"error": f"Missing required field: {e}"}), 400
    except Exception as e:
        logger.error(f"❌ Add admin error: {e}")
        return jsonify({"error": "Failed to add admin"}), 500


@app.route("/api/store-admins/<user_id>", methods=["PUT"])
def update_store_admin(user_id):
    data = request.get_json()
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_Users] "
            f"SET username=?, useremail=?, userphone=?, store=?, GoogleReviewLink=? "
            f"WHERE user_id=? AND userrole='Admin'",
            (data["username"], data["useremail"], data["userphone"] or None,
             data["store"], data.get("GoogleReviewLink") or None, user_id),
        )
        conn.commit()
        cursor.close()
        cache.delete_prefix("user:")
        return jsonify({"success": "true"})
    except Exception as e:
        logger.error(f"❌ Update admin error: {e}")
        return jsonify({"error": "Update failed"}), 500


@app.route("/api/store-admins/<user_id>", methods=["DELETE"])
def delete_store_admin(user_id):
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_Users] SET userrole='Inactive' "
            f"WHERE user_id=? AND userrole='Admin'",
            (user_id,),
        )
        if cursor.rowcount == 0:
            cursor.execute(f"DELETE FROM [{schema}].[Wedtree_Users] WHERE user_id=?", (user_id,))
        conn.commit()
        cursor.close()
        cache.delete_prefix("user:")
        return jsonify({"success": "true"})
    except Exception as e:
        logger.error(f"❌ Delete admin error: {e}")
        return jsonify({"error": "Delete failed"}), 500


@app.route("/api/current-admin-store", methods=["GET"])
def get_current_admin_store():
    user_id = request.cookies.get("user_id")
    if not user_id:
        return jsonify({"GoogleReviewLink": None})
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT GoogleReviewLink FROM [{schema}].[Wedtree_Users] "
            f"WHERE user_id=? AND userrole='Admin'",
            (user_id,),
        )
        r = cursor.fetchone()
        cursor.close()
        return jsonify({"GoogleReviewLink": r.GoogleReviewLink or None if r else None})
    except Exception:
        return jsonify({"GoogleReviewLink": None})


# ----------------------------------------------------------- CUSTOMERS ------
@app.route("/api/customers", methods=["POST"])
def add_customer():
    data = request.get_json()
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
 
        cursor.execute(
            f"INSERT INTO [{schema}].[Wedtree_Customers] "
            f"(Cust_name, Cust_email, Cust_phone, Cust_FirstName, Cust_LastName, "
            f"DateOfBirth, AnniversaryDate, Cust_area, Cust_city, Cust_pincode) "
            f"VALUES (?,?,?,?,?,?,?,?,?,?)",
            (
                data["Cust_name"],
                data.get("Cust_email"),
                data.get("Cust_phone"),
                data["Cust_FirstName"],
                data.get("Cust_LastName"),
                data.get("DateOfBirth"),
                data.get("AnniversaryDate"),
                data.get("Cust_area"),
                data.get("Cust_city"),
                data.get("Cust_pincode"),   # ← new field
            ),
        )
        conn.commit()
        cursor.close()
        return jsonify({"Cust_name": data["Cust_name"], "success": True})
    except Exception as e:
        logger.error(f"❌ Add customer error: {e}")
        return jsonify({"error": "Failed to save customer"}), 500

# ------------------------------------------------------ CUSTOMER REVIEWS ----
@app.route("/api/customer-reviews", methods=["POST"])
def save_customer_review():
    data = request.get_json()
    questions = data.get("Questions", [])
    overall_rating = float(data.get("OverallRating", 0))
    
    logger.info(f"📥 Survey: {len(questions)} Qs | Rating: {overall_rating}")
    
    if not questions:
        return jsonify({"error": "No questions provided", "savedCount": 0}), 400

    try:
        conn   = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")

        customer_name  = data.get("CustomerName", "Anonymous")
        customer_email = data.get("CustomerEmail")
        customer_phone = data.get("CustomerPhone")
        store_name     = data.get("StoreName", "Default Store")
        survey_date    = data.get("Date", datetime.now().strftime("%Y-%m-%d %H:%M:%S"))

        if overall_rating > 3.9:
            sentiment = "Positive"
        elif overall_rating >= 3:
            sentiment = "Neutral"
        else:
            sentiment = "Negative"

        # 1. Duplicate Check (Prevents double-clicks/spam)
        cutoff = (datetime.now() - timedelta(minutes=5)).strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute(
            f"SELECT COUNT(*) FROM [{schema}].[Wedtree_CustomerReviews] "
            f"WHERE CustomerName=? AND ISNULL(CustomerEmail, '')=? AND Date>=? AND Rating=?",
            (customer_name, customer_email or "", cutoff, overall_rating),
        )
        
        # If matching rows >= the number of questions, it's already saved
        if cursor.fetchone()[0] >= len(questions):
            cursor.close()
            return jsonify({"warning": "Recent duplicate detected", "savedCount": 0})

        # 2. Efficient Bulk Insert (Single DB transaction for all questions)
        insert_query = f"""
            INSERT INTO [{schema}].[Wedtree_CustomerReviews] 
            (CustomerName, CustomerEmail, CustomerPhone, Rating, Date, StoreName, 
             Question, Answer, Ques_rating, Sentiment) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """
        
        insert_data = [
            (
                customer_name, 
                customer_email, 
                customer_phone,
                round(overall_rating, 1), 
                survey_date, 
                store_name,
                q.get("question", "N/A")[:500], 
                q.get("answer", "No response")[:1000],
                q.get("ques_rating"), 
                sentiment
            )
            for q in questions
        ]

        cursor.executemany(insert_query, insert_data)
        saved = len(insert_data)

        conn.commit()
        cursor.close()

        # 3. Cache Invalidation (Instantly updates the Super Admin Dashboard)
        cache.delete_prefix("analytics:")

        return jsonify({"success": True, "savedCount": saved, "sentiment": sentiment})

    except Exception as e:
        logger.error(f"❌ Save review error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/api/customer-reviews", methods=["GET"])
def get_customer_reviews():
    try:
        store_filter = request.args.get("store")
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        q = (
            f"SELECT ReviewId, CustomerName, CustomerEmail, CustomerPhone, Rating, Date, "
            f"StoreName, Question, Answer, Ques_rating, Sentiment, Status, "
            f"Status_Timestamp, Approved_Person, Status_Comments "
            f"FROM [{schema}].[Wedtree_CustomerReviews] WHERE 1=1"
        )
        params = []
        if store_filter:
            q += " AND StoreName=?"
            params.append(store_filter)
        q += " ORDER BY Date DESC"
        cursor.execute(q, params)
        reviews = [{
            "ReviewId": r.ReviewId,
            "CustomerName": r.CustomerName,
            "CustomerEmail": r.CustomerEmail or "",
            "CustomerPhone": r.CustomerPhone or "",
            "Rating": float(r.Rating),
            "Date": r.Date,
            "StoreName": r.StoreName,
            "Question": r.Question,
            "Answer": r.Answer or "No response",
            "Ques_rating": float(r.Ques_rating) if r.Ques_rating else None,
            "Sentiment": r.Sentiment or "Unknown",
            "Status": r.Status or "pending",
            "Status_Timestamp": str(r.Status_Timestamp) if r.Status_Timestamp else None,
            "Approved_Person": r.Approved_Person if hasattr(r, "Approved_Person") else None,
            "Status_Comments": r.Status_Comments if hasattr(r, "Status_Comments") else None,
        } for r in cursor.fetchall()]
        cursor.close()
        return jsonify(reviews)
    except Exception as e:
        logger.error(f"❌ Reviews fetch error: {e}")
        return jsonify({"error": "Failed to fetch reviews"}), 500


@app.route("/api/customer-reviews/status", methods=["PUT"])
def update_review_status():
    try:
        data = request.get_json()
        new_status = data.get("status")
        customer_name = data.get("customerName")
        store_name = data.get("storeName")
        survey_date = data.get("date")
        rating = data.get("rating")
        approved_person = data.get("approvedPerson", "Unknown")
        status_comments = data.get("statusComments", "")

        if new_status not in ("approved", "pending", "rejected"):
            return jsonify({"error": "Invalid status"}), 400
        if not all([customer_name, store_name, survey_date]):
            return jsonify({"error": "Missing required fields"}), 400

        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_CustomerReviews] "
            f"SET Status=?, Status_Timestamp=?, Approved_Person=?, Status_Comments=? "
            f"WHERE CustomerName=? AND StoreName=? "
            f"AND CONVERT(VARCHAR(10),Date,120)=? AND Rating=?",
            (new_status, ts, approved_person, status_comments,
             customer_name, store_name, survey_date, rating),
        )
        affected = cursor.rowcount
        conn.commit()
        cursor.close()
        cache.delete_prefix("analytics:")
        return jsonify({"success": True, "status": new_status,
                        "updatedCount": affected, "timestamp": ts})
    except Exception as e:
        logger.error(f"❌ Update status error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/customer-reviews/status-history", methods=["GET"])
def get_status_history():
    try:
        customer_name = request.args.get("customerName")
        store_name = request.args.get("storeName")
        review_date = request.args.get("date")
        if not all([customer_name, store_name, review_date]):
            return jsonify({"error": "Missing required parameters"}), 400

        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT DISTINCT CustomerName, StoreName, Status, Status_Timestamp, "
            f"Approved_Person, Status_Comments, Rating, Date "
            f"FROM [{schema}].[Wedtree_CustomerReviews] "
            f"WHERE CustomerName=? AND StoreName=? AND CONVERT(VARCHAR(10),Date,120)=? "
            f"ORDER BY Status_Timestamp DESC",
            (customer_name, store_name, review_date),
        )
        results = [{
            "customerName": r.CustomerName, "storeName": r.StoreName,
            "status": r.Status, "timestamp": r.Status_Timestamp,
            "approvedBy": r.Approved_Person, "comments": r.Status_Comments,
            "rating": float(r.Rating) if r.Rating else None,
            "reviewDate": str(r.Date) if r.Date else None,
        } for r in cursor.fetchall()]
        cursor.close()
        return jsonify(results)
    except Exception as e:
        logger.error(f"❌ Status history error: {e}")
        return jsonify({"error": str(e)}), 500


# ----------------------------------------------------------- ANALYTICS ------

@app.route("/api/analytics/stores", methods=["GET"])
def get_store_analytics():
    cached = cache.get("analytics:stores")
    if cached is not None:
        logger.info("✅ Analytics:stores served from cache")
        return jsonify(cached)

    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(f"""
        WITH SurveyGroups AS (
            SELECT
                StoreName,
                CustomerName, CustomerEmail, CustomerPhone,
                CAST(Date AS DATE) as SurveyDate,
                CASE
                    WHEN CustomerPhone IS NOT NULL AND CustomerPhone != ''
                        THEN CONCAT('P_', CustomerPhone, '_', CAST(Date AS DATE))
                    WHEN CustomerEmail IS NOT NULL AND CustomerEmail != ''
                        THEN CONCAT('E_', LOWER(CustomerEmail), '_', CAST(Date AS DATE))
                    ELSE CONCAT('N_', CustomerName, '_', CAST(Date AS DATE))
                END as survey_id,
                MAX(Rating) as survey_rating,
                COUNT(*) as question_count,
                AVG(CASE WHEN Ques_rating IS NOT NULL AND Ques_rating BETWEEN 1 AND 5
                    THEN Ques_rating ELSE NULL END) as avg_ques_rating
            FROM [{schema}].[Wedtree_CustomerReviews]
            WHERE StoreName IS NOT NULL AND StoreName != ''
                AND StoreName NOT LIKE '%test%'
            GROUP BY StoreName, CustomerName, CustomerEmail, CustomerPhone, CAST(Date AS DATE)
        )
        SELECT
            sg.StoreName as store,
            COUNT(*) as total_reviews,
            SUM(CASE WHEN sg.survey_rating <= 2 THEN 1 ELSE 0 END) as negative_reviews,
            ROUND(CAST(AVG(CAST(survey_rating AS DECIMAL(10,2))) AS FLOAT), 1) as avg_rating,
            CASE
                WHEN AVG(sg.avg_ques_rating) IS NOT NULL
                    THEN ROUND(AVG(sg.avg_ques_rating) * 20, 0)
                ELSE ROUND(AVG(sg.survey_rating) * 20, 0)
            END as csat_score,
            COUNT(*) as unique_customers,
            MAX(sg.SurveyDate) as last_review
        FROM SurveyGroups sg
        GROUP BY sg.StoreName
        ORDER BY total_reviews DESC
        """)
        rows = cursor.fetchall()
        cursor.close()

        data = [{
            "store": str(r.store).strip(),
            "total_reviews": int(r.total_reviews),
            "negative_reviews": int(r.negative_reviews),
            "avg_rating": float(r.avg_rating),
            "csat_score": int(r.csat_score) if r.csat_score else 0,
            "unique_customers": int(r.unique_customers),
            "last_review": str(r.last_review) if r.last_review else None,
        } for r in rows]

        cache.set("analytics:stores", data, ttl=ANALYTICS_TTL)
        logger.info(f"✅ Analytics: {len(data)} stores fetched and cached")
        return jsonify(data)
    except Exception as e:
        logger.error(f"❌ Analytics error: {e}")
        return jsonify({"error": "Failed to fetch analytics"}), 500


def _next_month(dt: datetime) -> datetime:
    if dt.month == 12:
        return dt.replace(year=dt.year + 1, month=1)
    return dt.replace(month=dt.month + 1)


@app.route("/api/analytics/monthly-comparison", methods=["GET"])
def get_monthly_comparison():
    cached = cache.get("analytics:monthly")
    if cached is not None:
        logger.info("✅ Analytics:monthly served from cache")
        return jsonify(cached)

    try:
        end_date = datetime.now()
        start_date = (end_date - timedelta(days=180)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        start_str = start_date.strftime("%Y-%m-%d 00:00:00")
        end_str = end_date.strftime("%Y-%m-%d 23:59:59")

        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")

        cursor.execute(
            f"SELECT DISTINCT StoreName FROM [{schema}].[Wedtree_CustomerReviews] "
            f"WHERE StoreName IS NOT NULL AND StoreName != '' AND StoreName NOT LIKE '%test%'"
        )
        stores = [row[0].strip() for row in cursor.fetchall() if row[0]]
        logger.info(f"🏪 Monthly: {len(stores)} stores")

        if stores:
            placeholders = ",".join(["?"] * len(stores))
            cursor.execute(f"""
            WITH UniqueSurveys AS (
                SELECT DISTINCT
                    CASE
                        WHEN CustomerPhone IS NOT NULL AND CustomerPhone != ''
                            THEN CONCAT('P_', CustomerPhone, '_', CAST(Date AS DATE))
                        WHEN CustomerEmail IS NOT NULL AND CustomerEmail != ''
                            THEN CONCAT('E_', LOWER(CustomerEmail), '_', CAST(Date AS DATE))
                        ELSE CONCAT('N_', CustomerName, '_', CAST(Date AS DATE))
                    END as survey_id,
                    YEAR(Date) as yr,
                    MONTH(Date) as mo
                FROM [{schema}].[Wedtree_CustomerReviews]
                WHERE CAST(Date AS DATE) >= CAST(? AS DATE)
                  AND CAST(Date AS DATE) <= CAST(? AS DATE)
                  AND StoreName IN ({placeholders})
            )
            SELECT yr, mo, COUNT(DISTINCT survey_id) as review_count
            FROM UniqueSurveys
            GROUP BY yr, mo
            ORDER BY yr, mo
            """, [start_date.strftime("%Y-%m-%d"), end_date.strftime("%Y-%m-%d")] + stores)
        else:
            cursor.execute("SELECT 1 WHERE 1 = 0")

        review_counts = {}
        for row in cursor.fetchall():
            try:
                yr, mo, cnt = row.yr, row.mo, row.review_count
            except AttributeError:
                yr, mo, cnt = row[0], row[1], row[2]
            review_counts[f"{yr}-{mo:02d}"] = cnt
        cursor.close()

        result = []
        cur = start_date.replace(day=1)
        while cur <= end_date:
            key = f"{cur.year}-{cur.month:02d}"
            result.append({
                "month": cur.strftime("%b %Y"),
                "month_key": key,
                "orders": 0,
                "reviews": review_counts.get(key, 0),
            })
            cur = _next_month(cur)

        shopify_result = {}

        def _fetch_shopify():
            try:
                shopify_result.update(
                    get_shopify_client().get_monthly_order_counts(start_str, end_str, stores)
                )
            except Exception as e:
                logger.error(f"❌ Shopify thread error: {e}")

        t = threading.Thread(target=_fetch_shopify, daemon=True)
        t.start()
        t.join(timeout=15)

        if t.is_alive():
            logger.warning("⚠️ Shopify timed out — orders will be 0 this render")
        else:
            for row in result:
                row["orders"] = shopify_result.get(row["month_key"], 0)

        cache.set("analytics:monthly", result, ttl=MONTHLY_TTL)
        logger.info(f"✅ Monthly comparison built: {len(result)} months")
        return jsonify(result)

    except Exception as e:
        logger.error(f"❌ Monthly comparison error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify([]), 200


@app.route("/api/analytics/invalidate-cache", methods=["POST"])
def invalidate_analytics_cache():
    cache.delete_prefix("analytics:")
    cache.delete_prefix("shopify:")
    cache.delete("google:reviews")
    logger.info("✅ Analytics cache invalidated")
    return jsonify({"success": True})


# ----------------------------------------------------------- STORES ---------

@app.route("/api/stores", methods=["GET"])
def get_stores():
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT DISTINCT store FROM [{schema}].[Wedtree_Users] "
            f"WHERE userrole='Admin' AND store IS NOT NULL AND store!='' ORDER BY store"
        )
        stores = [r.store for r in cursor.fetchall()]
        cursor.close()
        return jsonify(stores)
    except Exception as e:
        logger.error(f"❌ Stores fetch error: {e}")
        return jsonify([]), 500


# --------------------------------------------------------- GOOGLE REVIEWS ---

@app.route("/api/google-reviews", methods=["GET"])
def get_google_reviews():
    cached = cache.get("google:reviews")
    if cached is not None:
        logger.info("✅ Google reviews served from cache")
        return jsonify(cached)

    try:
        reviews = get_graphql_service().get_google_reviews()
        store_map = {}
        for r in reviews:
            loc = r.get("store_location")
            rating = r.get("rating")
            if not loc or rating is None:
                continue
            if loc not in store_map:
                store_map[loc] = {"total_rating": 0, "count": 0}
            store_map[loc]["total_rating"] += rating
            store_map[loc]["count"] += 1

        result = [
            {"store_location": loc,
             "average_rating": round(d["total_rating"] / d["count"], 1),
             "total_reviews": d["count"]}
            for loc, d in store_map.items()
        ]
        cache.set("google:reviews", result, ttl=GOOGLE_TTL)
        return jsonify(result)
    except Exception as e:
        logger.error(f"❌ Google reviews error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/test-graphql", methods=["GET"])
def test_graphql():
    try:
        token = get_graphql_service().get_access_token()
        if token:
            return jsonify({"status": "success", "token_preview": token[:50] + "..."})
        return jsonify({"status": "error", "message": "Authentication failed"}), 401
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route("/api/admin-store-link", methods=["GET"])
def get_admin_store_link():
    store_name = request.args.get("store")
    if not store_name:
        return jsonify({"GoogleReviewLink": None})
    try:
        conn = get_fabric_connection()
        cursor = conn.cursor()
        schema = os.getenv("SCHEMA", "dbo")
        cursor.execute(
            f"SELECT TOP 1 GoogleReviewLink FROM [{schema}].[Wedtree_Users] "
            f"WHERE store=? AND userrole='Admin' AND GoogleReviewLink IS NOT NULL",
            (store_name,),
        )
        r = cursor.fetchone()
        cursor.close()
        return jsonify({"GoogleReviewLink": r.GoogleReviewLink if r else None})
    except Exception as e:
        logger.error(f"❌ Admin store link error: {e}")
        return jsonify({"GoogleReviewLink": None})


@app.route("/api/super-admin/profile", methods=["PUT"])
def update_super_admin_profile():
    try:
        user_id = request.cookies.get("user_id")
        if not user_id:
            return jsonify({"error": "Please login first"}), 401

        data = request.get_json()
        schema = os.getenv("SCHEMA", "dbo")
        conn = get_fabric_connection()
        cursor = conn.cursor()

        cursor.execute(
            f"SELECT userrole FROM [{schema}].[Wedtree_Users] WHERE user_id=? AND userrole='Super Admin'",
            (user_id,),
        )
        if not cursor.fetchone():
            cursor.close()
            return jsonify({"error": "Unauthorized"}), 403

        fields, params = [], []
        if "name" in data:
            fields.append("username=?")
            params.append(data["name"])
        if "email" in data:
            fields.append("useremail=?")
            params.append(data["email"].lower().strip())
        if "phone" in data:
            fields.append("userphone=?")
            params.append(data["phone"])
        if not fields:
            return jsonify({"error": "No fields to update"}), 400

        params.append(user_id)
        cursor.execute(
            f"UPDATE [{schema}].[Wedtree_Users] SET {', '.join(fields)} WHERE user_id=?", params
        )
        conn.commit()

        cursor.execute(
            f"SELECT user_id, username, useremail, userphone, userrole, store, GoogleReviewLink "
            f"FROM [{schema}].[Wedtree_Users] WHERE user_id=?",
            (user_id,),
        )
        u = cursor.fetchone()
        cursor.close()

        cache.delete_prefix("user:")

        return jsonify({"success": True, "user": {
            "user_id": u.user_id, "username": u.username,
            "useremail": u.useremail, "userphone": u.userphone,
            "userrole": u.userrole, "store": u.store,
            "GoogleReviewLink": u.GoogleReviewLink,
        }})
    except Exception as e:
        logger.error(f"❌ Update super admin error: {e}")
        return jsonify({"error": "Failed to update profile"}), 500

# ==================== ENTRY POINT ====================

@https_fn.on_request()
def api(req: https_fn.Request) -> https_fn.Response:
    if not firebase_admin._apps:
        initialize_app()
    with app.request_context(req.environ):
        rv = app.full_dispatch_request()
        return https_fn.Response(
            response=rv.get_data(),
            status=rv.status_code,
            headers=dict(rv.headers),
            mimetype=rv.mimetype
        )