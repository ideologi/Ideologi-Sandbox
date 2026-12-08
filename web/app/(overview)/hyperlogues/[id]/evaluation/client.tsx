"use client";

import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { EvaluationPair } from "./page";
import EvaulationNav from "@/app/ui/evaluation/evaluationCompareNav";
import { HyperlogueHeader } from "@/components/HyperlogueHeader";
import VersusComparison from "@/app/ui/hyperlogues/VersusComparison";
import Slider from "@/components/ui/slider";
import DetailEvaluation from "@/components/evaluation/DetailEvaluation";
import RichTextEditor from "@/components/editor/RichTextEditor";
import { activityEvents, ACTIVITY_EVENTS } from "@/app/lib/events";
import { markEvaluationsCompleted } from "@/app/lib/notifications/helpers";
import { useToast } from "@/app/hooks/use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";

interface DebateUIProps {
  pairs: EvaluationPair[];
  hyperlogue: any;
  user: any;
}

export default function DebateUI(
  { pairs, hyperlogue, user }: DebateUIProps
) {
  // Filter valid pairs immediately to prevent issues
  const validPairs = pairs.filter(p => p && p.submission1 && p.submission2);

  const [selectedMatch, setSelectedMatch] = useState(0);
  const [isReadAll, setIsReadAll] = useState(false);
  const [isActive, setIsActive] = useState(0);
  const [leftValue, setLeftValue] = useState(50);
  const [rightValue, setRightValue] = useState(50);
  const [selectedSide, setSelectedSide] = useState<'left' | 'right'>('left');
  const [sliderValue, setSliderValue] = useState(50);
  const [readSubmissions, setReadSubmissions] = useState<Set<'left' | 'right'>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [pairsState, setPairsState] = useState<EvaluationPair[]>([]);
  const [allPairsEvaluated, setAllPairsEvaluated] = useState(false);
  const [resetSlider, setResetSlider] = useState(0); // Add a counter to force slider reset
  const [isInitialized, setIsInitialized] = useState(false);

  const { toast} = useToast()

  // Refs to track timeouts for cleanup
  const navigationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const evaluationEndTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const allDoneTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize the pairsState with the provided pairs
  useEffect(() => {
    if (validPairs.length > 0 && pairsState.length === 0) {
      setPairsState(validPairs);
    }
    setIsInitialized(true);
  }, [validPairs]);

  // Find the first unevaluated pair when component mounts
  useEffect(() => {
    if (pairsState.length > 0) {
      // Find the first unevaluated pair
      const firstUnevaluatedIndex = pairsState.findIndex(pair => !pair.isEvaluated);
      if (firstUnevaluatedIndex !== -1 && firstUnevaluatedIndex !== selectedMatch) {
        // Navigate to the first unevaluated pair
        setSelectedMatch(firstUnevaluatedIndex);
      }
    }
  }, [pairsState]);

  // Get the current pair safely
  const currentPair = pairsState[selectedMatch] || null;

  useEffect(() => {
    setIsReadAll(readSubmissions.size >= 1);
  }, [readSubmissions]);

  useEffect(() => {
    // Ensure mindshare values total 100%
    // When rightValue changes, update leftValue
    setLeftValue(100 - rightValue);
  }, [rightValue]);

  // Check if all pairs are evaluated
  useEffect(() => {
    if (pairsState.length > 0) {
      const allEvaluated = pairsState.every(pair => pair.isEvaluated);
      setAllPairsEvaluated(allEvaluated);
    }
  }, [pairsState]);

  // Reset states when changing to a new pair
  useEffect(() => {
    // Always reset these values when the selected pair changes
    setReadSubmissions(new Set());
    setSliderValue(50);
    setRightValue(50);
    setSelectedSide('left');
    setLeftValue(50);
    setFeedbackMessage("");
    setIsReadAll(false); // Explicitly reset isReadAll
    setResetSlider(prev => prev + 1); // Increment counter to force slider reset

    // Check if current pair is already evaluated and automatically move to next unevaluated pair
    const currentPair = pairsState[selectedMatch];
    if (currentPair?.isEvaluated) {
      navigateToNextValidPair();
    }
  }, [selectedMatch]);

  const handleSliderChange = (value: number) => {
    // Only allow slider changes if both submissions have been read
    if (isReadAll) {
      setSliderValue(value);
      // Reversed: slider value now directly maps to rightValue
      setRightValue(value);
      // leftValue is calculated from rightValue
      setLeftValue(100 - value);
    }
  };

  const handleSideSelect = (side: 'left' | 'right') => {
    setSelectedSide(side);
    setReadSubmissions(prev => new Set([...prev, side]));
  };

  const navigateToNextValidPair = () => {
    if (pairsState.length === 0) return;

    // Find the next unevaluated pair
    for (let i = 1; i <= pairsState.length; i++) {
      const nextIndex = (selectedMatch + i) % pairsState.length;
      const nextPair = pairsState[nextIndex];

      if (nextPair && !nextPair.isEvaluated) {
        // Found a valid unevaluated pair
        // Clear any existing navigation timeout
        if (navigationTimeoutRef.current) {
          clearTimeout(navigationTimeoutRef.current);
        }
        navigationTimeoutRef.current = setTimeout(() => {
          setSelectedMatch(nextIndex);
          navigationTimeoutRef.current = null;
        }, 500);
        return;
      }
    }

    // If we reach here, there are no more unevaluated pairs
    setAllPairsEvaluated(true);
    // Clear any existing redirect timeout
    if (redirectTimeoutRef.current) {
      clearTimeout(redirectTimeoutRef.current);
    }
    redirectTimeoutRef.current = setTimeout(() => {
      window.location.href = `/hyperlogues/${hyperlogue.id}`;
      redirectTimeoutRef.current = null;
    }, 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (!currentPair || !currentPair.submission1 || !currentPair.submission2) {
        throw new Error('Invalid pair data');
      }

      // Call the evaluation API endpoint
      const evaluationResponse = await fetch('/api/evaluation/submit', {
        method: 'POST',
        headers: {
          ...getCsrfHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pairId: String(currentPair.id),
          submissionId1: String(currentPair.submission1.id),
          mindShare1: leftValue,
          submissionId2: String(currentPair.submission2.id),
          mindShare2: rightValue,
        }),
      });

      const evaluationResult = await evaluationResponse.json();

      if (!evaluationResult.success) {
        // Check if evaluation period has ended
        if (evaluationResult.error === 'Evaluation period has ended') {
          // Show toast and redirect after delay
          toast({
            title: "Evaluation Period Ended",
            description: "The evaluation period for this hyperlogue has ended.",
            variant: "destructive",
          });

          // Clear any existing evaluation end timeout
          if (evaluationEndTimeoutRef.current) {
            clearTimeout(evaluationEndTimeoutRef.current);
          }
          evaluationEndTimeoutRef.current = setTimeout(() => {
            window.location.href = `/hyperlogues/${hyperlogue.id}`;
            evaluationEndTimeoutRef.current = null;
          }, 3000);
          return;
        }
        throw new Error(evaluationResult.error || 'Failed to submit evaluation');
      }

      // Submit feedback if user has entered any
      if (feedbackMessage && user?.privyId) {
        const feedbackResponse = await fetch('/api/evaluation/feedback', {
          method: 'POST',
          headers: {
            ...getCsrfHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            submissionId1: String(currentPair.submission1.id),
            submissionId2: String(currentPair.submission2.id),
            message: feedbackMessage,
          }),
        });

        const feedbackResult = await feedbackResponse.json();
        if (!feedbackResult.success) {
          console.error("Feedback submission error:", feedbackResult.error);
          // Continue even if feedback submission fails
        }
      }

      // Update the current pair's isEvaluated state to true
      setPairsState(prevState => {
        return prevState.map(pair => {
          if (pair.id === currentPair.id) {
            return { ...pair, isEvaluated: true };
          }
          return pair;
        });
      });

      // Check if all pairs are now evaluated
      const updatedPairs = pairsState.map(pair =>
        pair.id === currentPair.id ? { ...pair, isEvaluated: true } : pair
      );

      const allDone = updatedPairs.every(pair => pair.isEvaluated);

      if (allDone) {
        setAllPairsEvaluated(true);

        // Mark evaluations as completed to trigger notification
        markEvaluationsCompleted();

        // Emit event to refresh the activity timer when all evaluations are complete
        activityEvents.emit(ACTIVITY_EVENTS.EVALUATION_COMPLETED);

        // Clear any existing all-done timeout
        if (allDoneTimeoutRef.current) {
          clearTimeout(allDoneTimeoutRef.current);
        }
        allDoneTimeoutRef.current = setTimeout(() => {
          window.location.href = `/activity/share?evaluated=true`;
          allDoneTimeoutRef.current = null;
        }, 2000);
      } else {
        // Navigate to the next unevaluated pair
        navigateToNextValidPair();
      }

      // Also emit refresh event for any individual evaluation completion
      activityEvents.emit(ACTIVITY_EVENTS.REFRESH_TIMER);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit evaluation');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (navigationTimeoutRef.current) {
        clearTimeout(navigationTimeoutRef.current);
      }
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
      if (evaluationEndTimeoutRef.current) {
        clearTimeout(evaluationEndTimeoutRef.current);
      }
      if (allDoneTimeoutRef.current) {
        clearTimeout(allDoneTimeoutRef.current);
      }
    };
  }, []);

  // Check if all evaluations are completed
  if (allPairsEvaluated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8">
        <h1 className="text-2xl font-bold mb-4">All Evaluations Completed</h1>
        <p className="text-gray-600 mb-6">You have completed all your evaluations for this hyperlogue.</p>
        <Button
          variant="default"
          className="bg-black hover:bg-gray-800"
          onClick={() => window.location.href = `/hyperlogues/${hyperlogue.id}`}
        >
          Return to Hyperlogue
        </Button>
      </div>
    );
  }

  // Show loading state before initialization
  if (!isInitialized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mb-4"></div>
        <p className="text-gray-600">Loading evaluation pairs...</p>
      </div>
    );
  }

  // Handle case where there are no valid pairs at all
  if (pairsState.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8">
        <h1 className="text-2xl font-bold mb-4">No Evaluation Pairs</h1>
        <p className="text-gray-600 mb-6">
          There are no valid evaluation pairs available for this hyperlogue.
        </p>
        <Button
          variant="default"
          className="bg-black hover:bg-gray-800"
          onClick={() => window.location.href = `/hyperlogues/${hyperlogue.id}`}
        >
          Return to Hyperlogue
        </Button>
      </div>
    );
  }

  // Check if current pair is valid
  if (!currentPair || !currentPair.submission1 || !currentPair.submission2) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8">
        <h1 className="text-2xl font-bold mb-4">Invalid Evaluation Pair</h1>
        <p className="text-gray-600 mb-6">
          The current evaluation pair is missing or has invalid data.
        </p>
        <div className="flex gap-4 mb-6">
          <Button
            variant="outline"
            onClick={() => {
              // Find the next valid unevaluated pair
              for (let i = 0; i < pairsState.length; i++) {
                const idx = (i) % pairsState.length;
                if (!pairsState[idx].isEvaluated) {
                  setSelectedMatch(idx);
                  break;
                }
              }
            }}
          >
            Go to First Unevaluated Pair
          </Button>
        </div>
        <Button
          variant="default"
          className="bg-black hover:bg-gray-800"
          onClick={() => window.location.href = `/hyperlogues/${hyperlogue.id}`}
        >
          Return to Hyperlogue
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full">
      <div className="min-h-screen bg-white">
        <header className="sticky top-0 z-40 flex items-center justify-between border-b-2 border-gray-200 bg-white">
          <EvaulationNav
            currentPair={selectedMatch}
            totalPairs={pairsState.length}
            onPairChange={setSelectedMatch}
          />

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-4"
          >
            {error && (
              <p className="text-red-500 text-sm">{error}</p>
            )}
            {currentPair && currentPair.isEvaluated ? (
              <Button
                variant="outline"
                className="flex text-sm bg-gray-300 hover:bg-gray-300 text-gray-700 my-1 mr-4 cursor-not-allowed"
                disabled={true}
              >
                Already Submitted
              </Button>
            ) : (
              <Button
                variant="default"
                className="flex text-sm bg-black hover:bg-gray-800 my-1 mr-4"
                disabled={!isReadAll || isSubmitting}
              >
                {isSubmitting ? 'Submitting...' : 'Submit Evaluation'}
              </Button>
            )}
          </form>
        </header>

        <main className="mx-auto px-4 py-8">
          <div className="space-y-8">
            <div className="bg-white rounded-lg px-6 pb-6">
              <HyperlogueHeader
                title={hyperlogue.title}
                subtitle={hyperlogue.description || ""}
                authorImage={hyperlogue.user?.profilePictureUrl || "/assets/default_profile.svg"}
                authorId={hyperlogue.user?.privyId || ""}
                deadlinetext="Evaluation Deadline"
                stats={{
                  participants: hyperlogue.submissions?.length || 0,
                  crowdfund: "0 DEO",
                  completionDate: hyperlogue.evaluationCompletionDate
                    ? new Date(hyperlogue.evaluationCompletionDate).getTime()
                    : 0,
                }}
                showHeader={false}
                truncateDescription={true}
              />
              <VersusComparison
                leftId={currentPair.submission1?.id}
                leftScore={leftValue}
                leftName={currentPair.submission1?.title ?? 'Submission 1'}
                leftAvatar={currentPair.submission1?.user?.profilePictureUrl ?? ''}
                leftTitle={currentPair.submission1?.description ?? 'Submission 1 description'}
                rightId={currentPair.submission2?.id}
                rightScore={rightValue}
                rightName={currentPair.submission2?.title ?? 'Submission 2'}
                rightAvatar={currentPair.submission2?.user?.profilePictureUrl ?? ''}
                rightTitle={currentPair.submission2?.description ?? 'Submission 2 description'}
                question={currentPair.hyperlogue?.description || ''}
                selectedSide={selectedSide}
                onSideSelect={handleSideSelect}
              />

              <Slider
                min={0}
                max={100}
                step={1}
                defaultValue={50}
                value={sliderValue} // Use controlled value instead of defaultValue
                onChange={(value) => isReadAll && handleSliderChange(value)}
                disabled={!isReadAll}
                className={`w-full rounded-full appearance-none ${isReadAll ? "cursor-pointer" : "cursor-not-allowed opacity-50"} mb-8`}
                key={`slider-${resetSlider}`} // Force re-render when reset counter changes
              />

              {/* Evaluation Content Section */}
              <div className="pt-6 space-y-6">
                <DetailEvaluation
                  pair={currentPair}
                  selectedSide={selectedSide}
                />

                {/* Feedback Component */}
                <div className="mt-8 max-w-4xl mx-auto w-full flex flex-col items-center justify-center border-t pt-4">
                  <RichTextEditor
                    value={feedbackMessage}
                    onChange={(value) => setFeedbackMessage(value || "")}
                    className="w-full"
                    title="Feedback (Optional)"
                    key={`feedback-${selectedMatch}`} // Add key prop to force re-render when selectedMatch changes
                  />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
