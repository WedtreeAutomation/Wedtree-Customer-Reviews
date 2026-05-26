import React, { useState, useEffect, useCallback } from 'react';
import { User, ThumbsUp, ThumbsDown, ChevronLeft, ChevronRight, Star, Loader2, Sparkles, Heart } from 'lucide-react';

interface FabricQuestion {
  ques_no: number;
  question: string;
  answertype: 'Text' | 'Rating' | 'YesNo';
  is_active: boolean;
  store_tags?: string;
  /** 'all' | 'new' | 'existing'  (defaults to 'all' when absent) */
  customer_type?: 'all' | 'new' | 'existing';
}

interface CustomerData {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  orderId?: string;
  storeName?: string;
  [key: string]: any;
}

interface ReviewQuestionsProps {
  customer: CustomerData | null;
  adminStore?: string;
  isNewCustomer?: boolean;
  onComplete: (answers: Record<string, string>) => void;
}

const ReviewQuestions: React.FC<ReviewQuestionsProps> = ({ 
  customer,
  adminStore,
  isNewCustomer = false,
  onComplete,
}) => {
  const [, setAllQuestions]             = useState<FabricQuestion[]>([]);
  const [selectedQuestions, setSelectedQuestions]   = useState<FabricQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers]                       = useState<Record<string, string>>({});
  const [currentTextAnswer, setCurrentTextAnswer]   = useState('');
  const [isLoading, setIsLoading]                   = useState(true);
  const [isSubmitting, setIsSubmitting]             = useState(false);
  const [showFollowUp, setShowFollowUp]             = useState(false);
  const [currentRatingValue, setCurrentRatingValue] = useState<number | null>(null);
  const [followUpQuestion, setFollowUpQuestion]     = useState('');
  const [hoveredRating, setHoveredRating]           = useState<number | null>(null);
  const [isMobile, setIsMobile]                     = useState(false);

  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const getStoreName = useCallback(() => {
    if (adminStore) return adminStore;
    if (customer?.storeName) return customer.storeName;
    const localStore = localStorage.getItem('adminStore');
    if (localStore) return localStore;
    return sessionStorage.getItem('adminStore') || null;
  }, [adminStore, customer?.storeName]);

  // ── Question selection logic ──────────────────────────────────────────────────
  useEffect(() => {
    const loadQuestions = async () => {
      try {
        const storeName = getStoreName();
        const url = storeName
          ? `${VITE_API_BASE_URL}/questionnaire/active?store=${encodeURIComponent(storeName)}`
          : `${VITE_API_BASE_URL}/questionnaire/active`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch questions');

        const data: FabricQuestion[] = await response.json();
        const activeQuestions = data
          .filter(q => q.is_active)
          .sort((a, b) => a.ques_no - b.ques_no);

        setAllQuestions(activeQuestions);

        // ── Filter by customer_type ──────────────────────────────────────────
        // 'all' questions appear for everyone.
        // 'new' questions appear only for new customers.
        // 'existing' questions appear only for existing customers.
        const eligibleQuestions = activeQuestions.filter(q => {
          const ct = q.customer_type ?? 'all';
          if (ct === 'all') return true;
          if (ct === 'new')      return isNewCustomer;
          if (ct === 'existing') return !isNewCustomer;
          return true;
        });

        // ── Pick up to 3 questions with same logic as before ─────────────────
        const ratingQuestions = eligibleQuestions.filter(q => q.answertype === 'Rating');
        const yesNoQuestions  = eligibleQuestions.filter(q => q.answertype === 'YesNo');
        const textQuestions   = eligibleQuestions.filter(q => q.answertype === 'Text');

        let selected: FabricQuestion[] = [];

        if (eligibleQuestions.length <= 3) {
          selected = [...eligibleQuestions];
        } else {
          const otherCount = yesNoQuestions.length + textQuestions.length;

          if (otherCount === 0) {
            const shuffled = [...ratingQuestions];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            selected = shuffled.slice(0, 3);
          } else if (ratingQuestions.length <= 2) {
            selected = [...ratingQuestions];
            const others = [...yesNoQuestions, ...textQuestions];
            const shuffled = [...others];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            selected.push(...shuffled.slice(0, 3 - selected.length));
          } else {
            const shuffled = [...ratingQuestions];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            selected = shuffled.slice(0, 2);
            const others = [...yesNoQuestions, ...textQuestions];
            selected.push(others[Math.floor(Math.random() * others.length)]);
          }
        }

        // Sort: Rating questions first
        selected.sort((a, b) => {
          if (a.answertype === 'Rating' && b.answertype !== 'Rating') return -1;
          if (a.answertype !== 'Rating' && b.answertype === 'Rating') return 1;
          return 0;
        });

        setSelectedQuestions(selected);
      } catch (error) {
        console.error('❌ Fabric questions error:', error);
        setSelectedQuestions([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadQuestions();
  }, [getStoreName, isNewCustomer]);

  // ── Derived state ─────────────────────────────────────────────────────────────
  const currentQuestion  = selectedQuestions[currentQuestionIndex];
  const isLastQuestion   = currentQuestionIndex === selectedQuestions.length - 1;
  const isFirstQuestion  = currentQuestionIndex === 0;
  const isRatingQuestion = currentQuestion?.answertype === 'Rating';
  const isYesNoQuestion  = currentQuestion?.answertype === 'YesNo';

  // ── Navigation helpers ────────────────────────────────────────────────────────
  const restoreQuestionState = (questionIndex: number) => {
    const question = selectedQuestions[questionIndex];
    const questionKey = String(question?.ques_no || 0);
    const existingAnswer = answers[questionKey];

    setShowFollowUp(false);
    setCurrentTextAnswer('');
    setCurrentRatingValue(null);

    if (question?.answertype === 'Text' && existingAnswer && existingAnswer !== 'No response') {
      setCurrentTextAnswer(existingAnswer);
    } else if (question?.answertype === 'Rating' && existingAnswer) {
      const rating = parseInt(existingAnswer);
      setCurrentRatingValue(rating);
      const followUpKey = `followup_${question?.ques_no}`;
      const followUpAnswer = answers[followUpKey];
      if (followUpAnswer && rating <= 3) {
        setShowFollowUp(true);
        setCurrentTextAnswer(followUpAnswer);
        setFollowUpQuestion(`Why did you rate this ${rating}/5? Please tell us how we can improve:`);
      }
    }
  };

  const handleRatingAnswer = useCallback((rating: number) => {
    const questionKey = String(currentQuestion?.ques_no || 0);
    setAnswers(prev => ({ ...prev, [questionKey]: rating.toString() }));

    if (rating <= 3) {
      setCurrentRatingValue(rating);
      setShowFollowUp(true);
      setFollowUpQuestion(`Why did you rate this ${rating}/5? Please tell us how we can improve:`);
    } else {
      if (isLastQuestion) {
        saveToBackend({ ...answers, [questionKey]: rating.toString() });
      } else {
        nextQuestion();
      }
    }
  }, [currentQuestion?.ques_no, isLastQuestion, answers]);

  const handleFollowUpAnswer = () => {
    if (!currentTextAnswer.trim()) {
      alert('Please provide a reason for your rating to help us improve');
      return;
    }
    const questionKey = String(currentQuestion?.ques_no || 0);
    const followUpKey = `followup_${currentQuestion?.ques_no}`;
    const updatedAnswers = {
      ...answers,
      [questionKey]: currentRatingValue?.toString() || '',
      [followUpKey]: currentTextAnswer,
    };
    setAnswers(updatedAnswers);
    setShowFollowUp(false);
    setCurrentTextAnswer('');
    setCurrentRatingValue(null);
    setFollowUpQuestion('');
    setTimeout(() => { isLastQuestion ? saveToBackend(updatedAnswers) : nextQuestion(); }, 500);
  };

  const handleYesNoAnswer = useCallback((answer: string) => {
    const questionKey = String(currentQuestion?.ques_no || 0);
    const updatedAnswers = { ...answers, [questionKey]: answer };
    setAnswers(updatedAnswers);
    if (!isLastQuestion) setTimeout(() => nextQuestion(), 300);
  }, [answers, currentQuestion?.ques_no, isLastQuestion]);

  const saveCurrentAnswer = () => {
    const questionKey = String(currentQuestion?.ques_no || 0);
    if (isRatingQuestion || isYesNoQuestion) return answers;
    const updated = { ...answers, [questionKey]: currentTextAnswer || 'No response' };
    setAnswers(updated);
    return updated;
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < selectedQuestions.length - 1) {
      const next = currentQuestionIndex + 1;
      setCurrentQuestionIndex(next);
      restoreQuestionState(next);
    }
  };

  const previousQuestion = () => {
    if (showFollowUp) {
      setShowFollowUp(false);
      setCurrentTextAnswer('');
      setCurrentRatingValue(null);
      setFollowUpQuestion('');
      return;
    }
    if (currentQuestionIndex > 0) {
      saveCurrentAnswer();
      const prev = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prev);
      restoreQuestionState(prev);
    }
  };

  // ── Backend save ──────────────────────────────────────────────────────────────
  const saveToBackend = async (finalAnswers: Record<string, string>) => {
    setIsSubmitting(true);
    try {
      const ratingAnswers = Object.entries(finalAnswers)
        .filter(([key, value]) => !key.startsWith('followup_') && !isNaN(Number(value)) && Number(value) > 0 && Number(value) <= 5)
        .map(([_, value]) => Number(value));

      const overallRating5 = ratingAnswers.length > 0
        ? ratingAnswers.reduce((a, b) => a + b, 0) / ratingAnswers.length
        : 0;

      const storeName = getStoreName() || 'Default Store';

      const questionsForSave = selectedQuestions.map(q => {
        const questionKey = String(q.ques_no);
        const answer  = finalAnswers[questionKey] || 'No response';
        const followUp = finalAnswers[`followup_${q.ques_no}`];
        const isRatingQ = q.answertype === 'Rating';

        return {
          ques_no:     q.ques_no,
          question:    q.question,
          answertype:  q.answertype,
          answer:      isRatingQ ? (followUp || 'No reason provided') : answer,
          ques_rating: isRatingQ ? parseFloat(answer) : null,
        };
      });

      const payload = {
        ReviewId:       `R${Date.now()}`,
        CustomerName:   `${customer?.first_name || ''} ${customer?.last_name || ''}`.trim() || 'Anonymous',
        CustomerEmail:  customer?.email || null,
        CustomerPhone:  customer?.phone || null,
        OverallRating:  overallRating5,
        StoreName:      storeName,
        Date:           new Date().toISOString().split('T')[0],
        Questions:      questionsForSave,
      };

      const response = await fetch(`${VITE_API_BASE_URL}/customer-reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) console.error('❌ Backend save failed:', await response.text());
    } catch (error) {
      console.error('❌ Network error:', error);
    } finally {
      setIsSubmitting(false);
      onComplete(finalAnswers);
    }
  };

  const handleComplete = () => saveToBackend(saveCurrentAnswer());

  const progress = selectedQuestions.length > 0
    ? ((currentQuestionIndex + 1) / selectedQuestions.length) * 100
    : 0;

  const isAnswerSelected = () => {
    const questionKey = String(currentQuestion?.ques_no || 0);
    const answer = answers[questionKey];
    if (isRatingQuestion) return !!(answer && answer !== '');
    if (isYesNoQuestion)  return answer === 'Yes' || answer === 'No';
    return currentTextAnswer.trim() !== '';
  };

  // ── Sub-components ────────────────────────────────────────────────────────────
  const StarRating = () => {
    const questionKey = String(currentQuestion?.ques_no || 0);
    const currentRating = answers[questionKey] ? parseInt(answers[questionKey]) : 0;
    const starSize = isMobile ? 32 : 40;
    const starGap  = isMobile ? 12 : 20;
    return (
      <div className="star-rating-container">
        <div className="stars-wrapper" style={{ gap: `${starGap}px` }}>
          {[1, 2, 3, 4, 5].map(star => (
            <button key={star}
              className={`star-btn ${(hoveredRating || currentRating) >= star ? 'active' : ''}`}
              onClick={() => handleRatingAnswer(star)}
              onMouseEnter={() => setHoveredRating(star)}
              onMouseLeave={() => setHoveredRating(null)}
              disabled={isSubmitting}
            >
              <Star size={starSize}
                fill={(hoveredRating || currentRating) >= star ? '#fbbf24' : 'none'}
                stroke="#fbbf24" strokeWidth={1.5}
              />
            </button>
          ))}
        </div>
        <div className="rating-labels-new">
          <span>Poor</span><span>Good</span><span>Excellent</span>
        </div>
      </div>
    );
  };

  const renderFollowUp = () => (
    <div className="followup-container">
      <div className="followup-header">
        <Heart size={24} className="followup-icon" />
        <h3>We value your feedback</h3>
        <p>{followUpQuestion}</p>
      </div>
      <textarea value={currentTextAnswer} onChange={e => setCurrentTextAnswer(e.target.value)}
        placeholder="Please share your honest feedback..." rows={isMobile ? 3 : 3}
        className="followup-textarea" disabled={isSubmitting} />
      <button className="btn-submit-feedback" onClick={handleFollowUpAnswer}
        disabled={!currentTextAnswer.trim() || isSubmitting}>
        Submit Feedback & Continue
      </button>
    </div>
  );

  const renderAnswerInput = () => {
    if (showFollowUp) return renderFollowUp();
    if (isRatingQuestion) return <StarRating />;
    if (isYesNoQuestion) {
      const questionKey = String(currentQuestion?.ques_no || 0);
      const currentAnswer = answers[questionKey];
      const iconSize = isMobile ? 24 : 28;
      return (
        <div className="yesno-grid">
          <button className={`yesno-btn yes ${currentAnswer === 'Yes' ? 'selected' : ''}`}
            onClick={() => handleYesNoAnswer('Yes')} disabled={isSubmitting}>
            <ThumbsUp size={iconSize} /><span>Yes</span>
          </button>
          <button className={`yesno-btn no ${currentAnswer === 'No' ? 'selected' : ''}`}
            onClick={() => handleYesNoAnswer('No')} disabled={isSubmitting}>
            <ThumbsDown size={iconSize} /><span>No</span>
          </button>
        </div>
      );
    }
    return (
      <div className="text-input-container">
        <textarea value={currentTextAnswer} onChange={e => setCurrentTextAnswer(e.target.value)}
          placeholder="Share your thoughts with us..." rows={isMobile ? 4 : 4}
          className="question-textarea" disabled={isSubmitting} />
      </div>
    );
  };

  const toTitleCase = (str: string) =>
    str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

  // ── Render states ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="review-card">
        <div className="loading-container">
          <div className="loading-spinner" />
          <p>Loading your questions...</p>
        </div>
        <style>{sharedStyles}</style>
      </div>
    );
  }

  if (selectedQuestions.length === 0) {
    return (
      <div className="review-card">
        <div className="empty-container">
          <h3>No active questions available</h3>
          <p>Please contact the administrator to set up questions.</p>
          <button className="btn-complete" onClick={() => onComplete({})}>Complete</button>
        </div>
        <style>{sharedStyles}</style>
      </div>
    );
  }

  return (
    <div className="review-card">
      {isSubmitting && (
        <div className="submit-overlay">
          <div className="submit-loading">
            <Loader2 size={48} className="submit-spinner" />
            <h3>Submitting your review...</h3>
            <p>Please wait while we save your feedback</p>
          </div>
        </div>
      )}

      <div className={`content-wrapper ${isSubmitting ? 'blurred' : ''}`}>
        {/* Progress */}
        <div className="progress-section">
          <div className="progress-bar-container">
            <div className="progress-bar" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-text">Question {currentQuestionIndex + 1} of {selectedQuestions.length}</div>
        </div>

        {/* Customer greeting */}
        <div className="customer-info-section">
          <div className="customer-avatar"><User size={isMobile ? 16 : 20} /></div>
          <div className="customer-details">
            <h3>Hello {`${toTitleCase(customer?.first_name || '')} ${toTitleCase(customer?.last_name || '')}`.trim()}!</h3>
          </div>
        </div>

        {/* Question */}
        <div className="question-section">
          <div className="question-badge">
            <Sparkles size={14} />
            {currentQuestion?.answertype === 'Rating' && 'Rate Your Experience'}
            {currentQuestion?.answertype === 'YesNo'  && 'Quick Question'}
            {currentQuestion?.answertype === 'Text'   && 'Share Your Thoughts'}
          </div>
          <h2 className="question-text">{currentQuestion?.question}</h2>
        </div>

        {/* Answer */}
        <div className="answer-section">{renderAnswerInput()}</div>

        {/* Navigation */}
        <div className="navigation-buttons">
          {(!isFirstQuestion || showFollowUp) ? (
            <button className={`nav-btn prev ${isSubmitting ? 'disabled' : ''}`}
              onClick={previousQuestion} disabled={isSubmitting}>
              <ChevronLeft size={isMobile ? 16 : 18} />
              {!isMobile && 'Previous'}
            </button>
          ) : <div />}

          {!showFollowUp && (
            isLastQuestion ? (
              <button className={`nav-btn submit ${!isAnswerSelected() || isSubmitting ? 'disabled' : ''}`}
                onClick={handleComplete} disabled={!isAnswerSelected() || isSubmitting}>
                {isSubmitting ? 'Submitting...' : (isMobile ? 'Submit' : 'Submit Review')}
                {!isSubmitting && <ChevronRight size={isMobile ? 16 : 18} />}
              </button>
            ) : (
              <button className={`nav-btn next ${!isAnswerSelected() || isSubmitting ? 'disabled' : ''}`}
                onClick={nextQuestion} disabled={!isAnswerSelected() || isSubmitting}>
                Next <ChevronRight size={isMobile ? 16 : 18} />
              </button>
            )
          )}
        </div>
      </div>

      <style>{sharedStyles}</style>
    </div>
  );
};

// ── Styles (extracted to const to avoid duplication between render branches) ───
const sharedStyles = `
  .review-card {
    max-width: 800px;
    margin: 0 auto;
    background: linear-gradient(135deg, #ffffff 0%, #fff0f7 100%) !important;
    border-radius: clamp(20px, 5vw, 32px);
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(132, 1, 76, 0.05);
    position: relative;
    overflow: hidden;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .review-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 30px 60px -12px rgba(132, 1, 76, 0.2), 0 0 0 1px rgba(132, 1, 76, 0.1);
  }
  .submit-overlay {
    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.8); display: flex; align-items: center;
    justify-content: center; z-index: 1000; backdrop-filter: blur(4px);
  }
  .submit-loading {
    background: white; padding: clamp(20px,6vw,32px); border-radius: 24px;
    text-align: center; animation: slideUp 0.3s ease; margin: 16px;
    box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
  }
  .submit-spinner { animation: spin 1s linear infinite; color: #7b3068; margin-bottom: 16px; }
  .submit-loading h3 { margin: 0 0 8px; color: #1f2937; font-size: clamp(1rem,4vw,1.25rem); }
  .submit-loading p  { margin: 0; color: #6b7280; font-size: clamp(0.75rem,3vw,0.875rem); }
  .content-wrapper { transition: filter 0.3s ease; }
  .content-wrapper.blurred { filter: blur(4px); pointer-events: none; }
  @keyframes slideUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
  @keyframes spin    { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
  @keyframes shimmer { 100% { transform:translateX(100%); } }
  @keyframes fadeIn  { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
  @keyframes starPop { 0%{transform:scale(1);} 50%{transform:scale(1.2);} 100%{transform:scale(1);} }
  @keyframes pulse   { 0%,100%{transform:scale(1);} 50%{transform:scale(1.05);} }
  .progress-section {
    padding: clamp(16px,4vw,20px) clamp(20px,5vw,28px) 12px;
    background: linear-gradient(135deg, #7b3068, #7b3068);
    position: relative; overflow: hidden;
  }
  .progress-section::before {
    content:''; position:absolute; top:0; left:0; right:0; bottom:0;
    background: linear-gradient(90deg,transparent,rgba(255,255,255,0.1),transparent);
    transform:translateX(-100%); animation:shimmer 2s infinite;
  }
  .progress-bar-container { background:rgba(255,255,255,0.2); border-radius:20px; height:6px; overflow:hidden; }
  .progress-bar { height:100%; background:white; border-radius:20px; transition:width 0.3s ease; }
  .progress-text { text-align:right; margin-top:6px; color:white; font-size:clamp(0.688rem,3vw,0.75rem); font-weight:500; letter-spacing:0.3px; }
  .customer-info-section {
    display:flex; align-items:center; gap:12px;
    padding: clamp(12px,4vw,16px) clamp(16px,5vw,24px);
    background:rgba(255,255,255,0.5); border-bottom:1px solid rgba(132,1,76,0.1);
  }
  .customer-avatar {
    width:clamp(32px,8vw,40px); height:clamp(32px,8vw,40px);
    background:linear-gradient(135deg,#7b3068,#7b3068); border-radius:50%;
    display:flex; align-items:center; justify-content:center; color:white;
    box-shadow:0 4px 12px rgba(132,1,76,0.2);
  }
  .customer-details h3 { margin:0; font-size:clamp(1.125rem,5vw,1.3rem); font-weight:600; color:#1f2937; }
  .question-section { padding:clamp(20px,5vw,28px) clamp(20px,5vw,28px) 16px; text-align:center; }
  .question-badge {
    display:inline-flex; align-items:center; gap:6px; padding:6px 16px;
    background:linear-gradient(135deg,#fff0f7,#fff5f5); color:#7b3068; border-radius:100px;
    font-size:clamp(0.688rem,3vw,0.75rem); font-weight:600; margin-bottom:20px;
    border:1px solid rgba(132,1,76,0.2); letter-spacing:0.3px;
  }
  .question-text {
    font-size:clamp(0.875rem,4vw,1.2rem); font-weight:700;
    background:linear-gradient(135deg,#1f2937,#374151);
    background-clip:text; -webkit-background-clip:text; -webkit-text-fill-color:transparent;
    line-height:1.3; margin:0 0 12px;
  }
  .answer-section { padding:0 clamp(20px,5vw,28px) 20px; }
  .star-rating-container { text-align:center; animation:fadeIn 0.3s ease; }
  .stars-wrapper { display:flex; justify-content:center; margin-bottom:12px; flex-wrap:wrap; }
  .star-btn { background:none; border:none; cursor:pointer; padding:4px; transition:all 0.2s cubic-bezier(0.4,0,0.2,1); }
  .star-btn:hover:not(:disabled) { transform:scale(1.15) rotate(5deg); }
  .star-btn:disabled { cursor:not-allowed; opacity:0.6; }
  .star-btn.active svg { animation:starPop 0.3s cubic-bezier(0.68,-0.55,0.265,1.55); }
  .rating-labels-new { display:flex; justify-content:space-between; width:100%; max-width:340px; margin:0 auto; padding:0 8px; font-size:clamp(0.625rem,3vw,0.75rem); color:#9ca3af; font-weight:500; }
  .rating-labels-new span { flex:1; text-align:center; }
  .rating-labels-new span:first-child { text-align:left; }
  .rating-labels-new span:last-child  { text-align:right; }
  .yesno-grid { display:flex; gap:clamp(12px,4vw,20px); justify-content:center; flex-wrap:wrap; animation:fadeIn 0.3s ease; }
  .yesno-btn {
    display:flex; flex-direction:column; align-items:center; gap:10px;
    padding:clamp(16px,5vw,24px) clamp(24px,8vw,40px); border:2px solid #e5e7eb;
    border-radius:20px; background:white; cursor:pointer;
    transition:all 0.3s cubic-bezier(0.4,0,0.2,1); font-weight:600;
    font-size:clamp(0.875rem,3.5vw,1rem); flex:1; min-width:100px; color:#374151;
  }
  .yesno-btn:hover:not(:disabled) { transform:translateY(-4px); box-shadow:0 8px 20px rgba(0,0,0,0.1); }
  .yesno-btn.yes:hover:not(:disabled) { border-color:#10b981; background:linear-gradient(135deg,#f0fdf4,#dcfce7); }
  .yesno-btn.no:hover:not(:disabled)  { border-color:#ef4444; background:linear-gradient(135deg,#fef2f2,#fee2e2); }
  .yesno-btn.selected { border-color:#7b3068; background:linear-gradient(135deg,#fff0f7,#fff5f5); transform:scale(1.02); box-shadow:0 4px 12px rgba(132,1,76,0.2); }
  .yesno-btn:disabled { cursor:not-allowed; opacity:0.6; }
  .text-input-container { width:100%; animation:fadeIn 0.3s ease; }
  .question-textarea {
    width:100%; padding:clamp(12px,4vw,14px); border:2px solid #e5e7eb;
    background:white; border-radius:16px; font-size:clamp(0.875rem,3.5vw,0.95rem);
    font-family:inherit; resize:vertical; transition:all 0.2s ease;
  }
  .question-textarea:focus { outline:none; border-color:#7b3068; box-shadow:0 0 0 3px rgba(132,1,76,0.1); }
  .question-textarea:disabled { background:#f8f9fa; cursor:not-allowed; }
  .followup-container { text-align:center; animation:fadeIn 0.3s ease; }
  .followup-header {
    background:linear-gradient(135deg,#fff0f7,#fae8ff); padding:clamp(16px,4vw,20px);
    border-radius:20px; margin-bottom:20px; border:1px solid rgba(132,1,76,0.2);
  }
  .followup-icon { color:#7b3068; margin-bottom:12px; animation:pulse 1s ease infinite; }
  .followup-header h3 { margin:0 0 8px; font-size:clamp(0.875rem,3.5vw,1rem); color:#7b3068; font-weight:700; }
  .followup-header p  { margin:0; font-size:clamp(0.75rem,3vw,0.875rem); color:#7b3068; }
  .followup-textarea {
    width:100%; padding:clamp(12px,4vw,14px); border:2px solid #e5e7eb;
    background:white; border-radius:16px; font-size:clamp(0.875rem,3.5vw,0.95rem);
    font-family:inherit; resize:vertical; margin-bottom:16px; transition:all 0.2s ease;
  }
  .followup-textarea:focus { outline:none; border-color:#7b3068; box-shadow:0 0 0 3px rgba(132,1,76,0.1); }
  .followup-textarea:disabled { background:#f8f9fa; cursor:not-allowed; }
  .btn-submit-feedback {
    background:linear-gradient(135deg,#7b3068,#7b3068); color:white; border:none;
    padding:clamp(8px,3vw,10px) clamp(20px,6vw,24px); border-radius:100px;
    font-weight:600; font-size:clamp(0.75rem,3vw,0.875rem); cursor:pointer;
    transition:all 0.3s cubic-bezier(0.4,0,0.2,1); position:relative; overflow:hidden;
  }
  .btn-submit-feedback:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 8px 20px rgba(132,1,76,0.3); }
  .btn-submit-feedback:disabled { opacity:0.5; cursor:not-allowed; }
  .navigation-buttons {
    display:flex; justify-content:space-between;
    padding:8px clamp(20px,5vw,28px) clamp(20px,4vw,28px); gap:clamp(12px,3vw,16px);
    background:rgba(255,255,255,0.5); border-top:1px solid rgba(132,1,76,0.1);
  }
  .nav-btn {
    display:flex; align-items:center; gap:8px;
    padding:clamp(8px,3vw,10px) clamp(20px,5vw,28px); border:none; border-radius:100px;
    font-weight:600; font-size:clamp(0.75rem,3vw,0.875rem); cursor:pointer;
    transition:all 0.3s cubic-bezier(0.4,0,0.2,1); position:relative; overflow:hidden;
  }
  .nav-btn.prev { background:white; color:#7b3068; border:1.5px solid #7b3068; }
  .nav-btn.prev:hover:not(.disabled) { background:#fff0f7; transform:translateX(-4px); box-shadow:0 4px 12px rgba(132,1,76,0.15); }
  .nav-btn.next, .nav-btn.submit { background:linear-gradient(135deg,#7b3068,#7b3068); color:white; box-shadow:0 4px 15px rgba(132,1,76,0.2); }
  .nav-btn.next:hover:not(.disabled), .nav-btn.submit:hover:not(.disabled) { transform:translateX(4px); box-shadow:0 8px 25px rgba(132,1,76,0.4); }
  .nav-btn.disabled { opacity:0.4; cursor:not-allowed; transform:none; }
  .btn-complete {
    background:linear-gradient(135deg,#7b3068,#7b3068); color:white; border:none;
    padding:clamp(8px,3vw,10px) clamp(20px,6vw,24px); border-radius:100px;
    font-weight:600; cursor:pointer; font-size:clamp(0.75rem,3vw,0.875rem);
    transition:all 0.3s ease; box-shadow:0 4px 15px rgba(132,1,76,0.2);
  }
  .btn-complete:hover { transform:translateY(-2px); box-shadow:0 8px 25px rgba(132,1,76,0.3); }
  .loading-container, .empty-container { text-align:center; padding:clamp(40px,10vw,60px) clamp(20px,5vw,28px); }
  .loading-spinner { width:clamp(32px,8vw,40px); height:clamp(32px,8vw,40px); border:3px solid #fff0f7; border-top:3px solid #84014c; border-radius:50%; animation:spin 1s linear infinite; margin:0 auto 16px; }
  @media (max-width:480px) {
    .review-card { margin:12px; border-radius:20px; }
    .stars-wrapper { gap:8px !important; }
    .star-btn svg { width:28px !important; height:28px !important; }
    .yesno-btn { padding:12px 16px; min-width:80px; }
    .yesno-btn svg { width:20px; height:20px; }
    .nav-btn { padding:8px 16px; }
    .rating-labels-new { max-width:260px; }
  }
  @media (max-width:768px) { .review-card { margin:16px; } }
`;

export default ReviewQuestions;