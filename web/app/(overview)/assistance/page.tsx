import { validatePrivyToken } from "@/app/lib/server/utils";
import AssistanceStageNav from "@/app/ui/assistance/assistanceStageNav";
import FAQAccordion from "@/app/ui/assistance/faqAccordion";

const faqData = [
    {
        question: "What is Ideologi?",
        paragraphs: ["Ideologi is a platform that helps you connect, collaborate, and share ideas with like-minded individuals."]
    },
    {
        question: "How do I get started?",
        paragraphs: ["Sign up for an account, complete your profile, and start connecting with other users who share your interests."]
    },
    {
        question: "How can I connect with others?",
        paragraphs: ["You can find and follow other users, join communities, and participate in discussions around topics that interest you."]
    },
    // Hidden for the beta, pending pricing.
    // {
    //     question: "Is Ideologi free to use?",
    //     paragraphs: ["Yes, Ideologi offers a free tier with essential features. We also offer premium plans for users who want access to advanced features."]
    // }
];


export const dynamic = "force-dynamic";

export default async function AssistancePage() {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
        throw new Error("Not authenticated");
    }

    return (
        <div className="w-full h-full text-lg">
            <div className="w-full border-b border-gray-200 flex items-center justify-between">
                <AssistanceStageNav />
            </div>
            <div className="w-full py-8 max-w-[65%]">
                <div className="mb-8 px-4 pl-16">
                    <h1 className="text-xl text-gray-900 mb-4">Ideologi FAQ</h1>
                    <p className="text-gray-600">
                        Here is the latest list of frequently-asked questions for using Ideologi.
                        If your question cannot be answered here, please send us a message via the support page listed above.
                    </p>
                </div>
                <FAQAccordion faqData={faqData} />
            </div>
        </div>
    );
}
