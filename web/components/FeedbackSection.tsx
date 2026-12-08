import MarkdownRenderer from "@/components/MarkdownRenderer";

interface FeedbackMessage {
  id: string;
  message: string | null;
}

interface FeedbackMatch {
  id: number | string;
  title: string;
  feedbacks: FeedbackMessage[];
}

interface FeedbackSectionProps {
  matches: FeedbackMatch[];
}

const FeedbackSection = ({ matches }: FeedbackSectionProps) => {
  // Flatten all feedback messages from all matches into a single array
  const allFeedbacks = matches.flatMap(match =>
    match.feedbacks ? match.feedbacks.map((feedback, index) => ({
      ...feedback,
      originalIndex: index + 1
    })) : []
  );

  if (!allFeedbacks || allFeedbacks.length === 0) {
    return (
      <div className="mt-8">
        <div className="border-t-2"></div>
        <div className="mt-8 flex items-center justify-between mb-8">
          <h1 className="text-2xl font-semibold">Feedback</h1>
          {/* <div className="p-2 rounded-full border border-black">
            <Flag className="w-5 h-5" />
          </div> */}
        </div>
        <div className="text-gray-500 text-center py-8">
          No feedback available for this submission yet.
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="border-t-2"></div>
      <div className="mt-8 flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold">Feedback</h1>
        {/* <div className="p-2 rounded-full border border-black">
          <Flag className="w-5 h-5" />
        </div> */}
      </div>

      {allFeedbacks.map((feedback, index) => (
        <div key={feedback.id}>
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-semibold">Feedback {index + 1}</h2>
          </div>
          <div className="mb-6">
            {feedback.message ? (
              <MarkdownRenderer
                source={feedback.message}
                style={{
                  fontSize: "18px",
                  letterSpacing: "0.15px",
                  lineHeight: "28px",
                  color: "#374151",
                  fontFamily: "Figtree",
                  wordWrap: "break-word",
                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                  maxWidth: "100%",
                  backgroundColor: "transparent",
                }}
              />
            ) : (
              <p className="text-gray-700">No feedback message provided.</p>
            )}
          </div>
          {index < allFeedbacks.length - 1 && <div className="border-t-2 w-full mb-4"></div>}
        </div>
      ))}
    </div>
  );
};

export default FeedbackSection;
