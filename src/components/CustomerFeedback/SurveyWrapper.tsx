import React from 'react';
import { useNavigate, Routes, Route, Navigate } from 'react-router-dom';
import OrderLookup from './OrderLookup';
import CustomerForm from './CustomerForm';
import ReviewQuestions from './ReviewQuestions';
import ReviewThankYou from './ReviewThankYou';
import CustomerDatesForm from './CustomerDatesForm';

interface OdooOrder {
  id: number;
  name: string;
  date_order: string;
  amount_total: number;
  company_name?: string;
}

interface OdooCustomer {
  id?: number;
  name?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  anniversaryDate?: string;
}

interface OrderCustomerData {
  order: OdooOrder;
  customer: OdooCustomer;
}

interface CustomerFormData {
  firstName: string;
  lastName: string;
  email: string;
  city: string;
  phone: string;
  dateOfBirth?: string;
  anniversaryDate?: string;
}

// ✅ Union type for customerData
type CustomerData = CustomerFormData | OdooCustomer | null;

interface AppContextType {
  orderData: OrderCustomerData | null;
  customerData: CustomerData;
  answers: Record<number, string>;
  adminStore: string;
  setOrderData: (orderData: OrderCustomerData | null) => void;
  setCustomerData: (customer: CustomerData) => void;
  setAnswers: (answers: Record<number, string>) => void;
  setAdminStore: (store: string) => void;
}

const AppContext = React.createContext<AppContextType | null>(null);

const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [orderData, setOrderData] = React.useState<OrderCustomerData | null>(null);
  const [customerData, setCustomerData] = React.useState<CustomerData>(null);
  const [answers, setAnswers] = React.useState<Record<number, string>>({});
  const [adminStore, setAdminStore] = React.useState<string>('');

  React.useEffect(() => {
    const storedStore = localStorage.getItem('adminStore');
    if (storedStore) {
      setAdminStore(storedStore);
    }
  }, []);

  return (
    <AppContext.Provider value={{ 
      orderData, 
      customerData, 
      answers,
      adminStore,
      setOrderData, 
      setCustomerData, 
      setAnswers,
      setAdminStore
    }}>
      {children}
    </AppContext.Provider>
  );
};

const useAppContext = () => {
  const context = React.useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};

// ✅ Helper: Check if customer has 'name' property (OdooCustomer)
const hasNameProperty = (customer: CustomerData): customer is OdooCustomer => {
  return customer !== null && 'name' in customer;
};

// ✅ Helper: Check if customer is CustomerFormData
const isCustomerFormData = (customer: CustomerData): customer is CustomerFormData => {
  return customer !== null && 'firstName' in customer;
};

const OrderLookupPage: React.FC = () => {
  const navigate = useNavigate();
  const { setOrderData, setCustomerData, adminStore } = useAppContext();

  const handleOrderFound = (orderData: OrderCustomerData) => {
    setOrderData(orderData);
    
    if (orderData.customer && hasNameProperty(orderData.customer)) {
      setCustomerData(orderData.customer);
    }
    
    navigate('/customerfeedback/questions');
  };

  const handleNewCustomer = () => {
    navigate('/customerfeedback/new-customer');
  };

  return (
    <OrderLookup 
      onOrderFound={handleOrderFound}
      onNewCustomer={handleNewCustomer}
      storeName={adminStore}
    />
  );
};

// const CustomerDetailsPage: React.FC = () => {
//   const navigate = useNavigate();
//   const { orderData } = useAppContext();

//   if (!orderData) {
//     return <Navigate to="/customerfeedback" replace />;
//   }

//   const handleNewCustomer = () => navigate('/customerfeedback/new-customer');
//   const handleProceed = () => navigate('/customerfeedback/questions');
//   const handleBack = () => navigate('/customerfeedback');

//   return (
//     <CustomerDetails
//       orderData={orderData}
//       onNewCustomer={handleNewCustomer}
//       onProceed={handleProceed}
//       onBack={handleBack}
//     />
//   );
// };

const CustomerFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { setCustomerData } = useAppContext();

  const handleCustomerCreated = (customer: CustomerFormData) => {
    setCustomerData(customer);
    navigate('/customerfeedback/questions');
  };

  const handleBack = () => {
    navigate('/customerfeedback');
  };

  return <CustomerForm onCustomerCreated={handleCustomerCreated} onBack={handleBack} />;
};

// Update this in SurveyWrapper.tsx - ReviewQuestionsPage component
const ReviewQuestionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { orderData, customerData, setAnswers, adminStore } = useAppContext();

  if (!customerData) {
    return <Navigate to="/customerfeedback" replace />;
  }

  // ✅ Determine if this is a NEW customer
  const isNewCustomer = !orderData || !orderData.order; // No order = new customer

  const handleComplete = (answers: Record<number, string>) => {
    setAnswers(answers);
    navigate('/customerfeedback/customer-dates');
  };

  let reviewCustomer: any = {
    orderId: orderData?.order.name || '',
    storeName: orderData?.order.company_name || 'Default Store'
  };

  if (hasNameProperty(customerData)) {
    reviewCustomer.first_name = customerData.name?.split(' ')[0] || '';
    reviewCustomer.last_name = customerData.name?.split(' ').slice(1).join(' ') || '';
    reviewCustomer.email = customerData.email;
    reviewCustomer.phone = customerData.phone;
  } else if (isCustomerFormData(customerData)) {
    reviewCustomer.first_name = customerData.firstName;
    reviewCustomer.last_name = customerData.lastName;
    reviewCustomer.email = customerData.email;
    reviewCustomer.phone = customerData.phone;
  }

  return (
    <ReviewQuestions
      customer={reviewCustomer}
      adminStore={adminStore}
      isNewCustomer={isNewCustomer}
      onComplete={handleComplete}
    />
  );
};

const CustomerDatesPage: React.FC = () => {
  const navigate = useNavigate();
  const { customerData, orderData, setCustomerData } = useAppContext();

  React.useEffect(() => {
    if (!customerData) {
      navigate('/customerfeedback');
      return;
    }

    // If customer already has date information (from CustomerForm), skip to thank you
    if (isCustomerFormData(customerData) && (customerData.dateOfBirth || customerData.anniversaryDate || customerData.city)) {
      navigate('/customerfeedback/thank-you');
      return;
    }
  }, [customerData, navigate]);

  if (!customerData) {
    return null;
  }

  if (isCustomerFormData(customerData) && (customerData.dateOfBirth || customerData.anniversaryDate || customerData.city)) {
    return null;
  }

  const handleDatesComplete = (dates: { dateOfBirth?: string; anniversaryDate?: string; city?: string }) => {
    if (hasNameProperty(customerData)) {
      const updatedCustomer = {
        ...customerData,
        dateOfBirth: dates.dateOfBirth,
        anniversaryDate: dates.anniversaryDate,
        city: dates.city
      };
      setCustomerData(updatedCustomer);
    } else if (isCustomerFormData(customerData)) {
      const updatedCustomer = {
        ...customerData,
        dateOfBirth: dates.dateOfBirth,
        anniversaryDate: dates.anniversaryDate,
        city: dates.city
      };
      setCustomerData(updatedCustomer);
    }
    navigate('/customerfeedback/thank-you');
  };

  const handleSkip = () => {
    navigate('/customerfeedback/thank-you');
  };

  let datesCustomer: any = {
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    orderId: orderData?.order.name || '',
    city: ''
  };

  if (hasNameProperty(customerData)) {
    datesCustomer.first_name = customerData.name?.split(' ')[0] || '';
    datesCustomer.last_name = customerData.name?.split(' ').slice(1).join(' ') || '';
    datesCustomer.email = customerData.email;
    datesCustomer.phone = customerData.phone;
    datesCustomer.city = (customerData as any).city || '';
  } else if (isCustomerFormData(customerData)) {
    datesCustomer.first_name = customerData.firstName;
    datesCustomer.last_name = customerData.lastName;
    datesCustomer.email = customerData.email;
    datesCustomer.phone = customerData.phone;
    datesCustomer.city = customerData.city || '';
  }

  return (
    <CustomerDatesForm 
      customer={datesCustomer}
      onComplete={handleDatesComplete}
      onSkip={handleSkip}
    />
  );
};

const ThankYouPage: React.FC = () => {
  const { orderData, adminStore } = useAppContext();
  const [adminStoreLink, setAdminStoreLink] = React.useState<string | null>(null);
  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
  
  React.useEffect(() => {
    const fetchStoreLink = async () => {
      const storeName = orderData?.order?.company_name || adminStore;
      
      if (!storeName) {
        console.warn('⚠️ No store name available');
        setAdminStoreLink(null);
        return;
      }
      
      try {
        const response = await fetch(`${VITE_API_BASE_URL}/admin-store-link?store=${encodeURIComponent(storeName)}`);
        const data = await response.json();
        setAdminStoreLink(data.GoogleReviewLink || null);
      } catch (error) {
        console.error('❌ Failed to fetch Google review link:', error);
        setAdminStoreLink(null);
      }
    };
    
    fetchStoreLink();
  }, [orderData, adminStore]);
  
  return <ReviewThankYou googleReviewLink={adminStoreLink} />;
};

export const CustomerFeedbackSurvey: React.FC = () => {
  return (
    <div className="backdrop-blur-md bg-white/10 rounded-2xl">
      <AppProvider>
        <Routes>
          <Route path="/" element={<OrderLookupPage />} />
          {/* <Route path="/customer" element={<CustomerDetailsPage />} /> */}
          <Route path="/new-customer" element={<CustomerFormPage />} />
          <Route path="/questions" element={<ReviewQuestionsPage />} />
          <Route path="/customer-dates" element={<CustomerDatesPage />} />
          <Route path="/thank-you" element={<ThankYouPage />} />
        </Routes>
      </AppProvider>
    </div>
  );
};