import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { fetchUserSubmission } from "@/app/lib/query/insight";
import { fetchUser } from "@/app/lib/data";
import Link from "next/link";
import Image from "next/image";
import { ScrollArea } from "@/components/ui/scroll-area";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { rehypeSanitizePlugin } from "@/app/lib/sanitization";
import {
    HyperlogueNavigationSource,
    hyperlogueBackHref,
} from "@/app/lib/types/navigation";

export const metadata: Metadata = {


    title: "Insight Details",
};

export const dynamic = "force-dynamic";
export default async function Page(
    props: {
        params: Promise<{ id: string }>,
        searchParams: Promise<{
            submissionId?: string,
            source?: HyperlogueNavigationSource,
            profileId?: string
        }>
    }
) {
    const searchParams = await props.searchParams;
    const params = await props.params;
    const hyperlogueId = params.id;
    const backHref = hyperlogueBackHref(searchParams.source, searchParams.profileId);

    // Redirect if no submissionId is provided
    // if (!submissionId) {
    //     redirect(`/hyperlogues/${hyperlogueId}`);
    // }

    try {
        // Fetch all data in parallel for better performance
        const [submission, user] = await Promise.all([
            fetchUserSubmission(hyperlogueId),
            fetchUser(),
        ]);

        if (!submission) {
            return notFound();
        }

        if (user?.privyId !== submission?.user?.privyId) {
            redirect(`/hyperlogues/${hyperlogueId}`);
        }

        return (
            <>
                <header className="sticky top-0 h-[59px] z-40 flex items-center justify-between border-b border-gray-200 bg-white">
                    <div className=" relative sticky top-0 w-full z-40 overflow-x-auto bg-white">
                        <div className="mx-auto px-2">
                            <div className="relative flex items-center gap-2 pl-2 w-full justify-between">
                                <div className="flex items-center gap-3 ">
                                    <Link href={backHref} className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors">
                                        <Image
                                            src="/assets/arrow.svg"
                                            alt="back"
                                            width={24}
                                            height={24}
                                            className="h-6 w-6"
                                        />
                                    </Link>
                                    <h1 className="flex text-xl font-bold text-gray-900">Insight Details</h1>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>
                <div className="p-6">

                    <div className="mt-8 max-w-4xl mx-auto">
                        <div className="flex items-start justify-between mb-6">
                            <div className="flex items-center space-x-4">
                                <div className="flex-shrink-0">
                                    <Image
                                        src={submission.user.profilePictureUrl || "/assets/default_profile.svg"}
                                        alt="profile"
                                        width={55}
                                        height={55}
                                        className="rounded-full"
                                    />
                                </div>
                                <div>
                                    <h1 className="text-3xl font-bold leading-tight">
                                        {submission.title || "Untitled Submission"}
                                    </h1>
                                    <p className="text-gray-600">by {submission.user.displayName}</p>
                                </div>
                            </div>
                        </div>
                        <div className="border-t-2 w-full"></div>

                        <div>
                            <ScrollArea className="mt-6">
                                <div className="space-y-4 font-normal text-xl text-gray-800">
                                    {submission.description ? (
                                        <MarkdownRenderer
                                            source={submission.description}
                                            style={{
                                                fontSize: "20px",
                                                letterSpacing: "0.2px",
                                                lineHeight: "36px",
                                                color: "#1f2937",
                                                fontFamily: "Figtree",
                                                wordWrap: "break-word",
                                                overflowWrap: "break-word",
                                                wordBreak: "break-word",
                                                maxWidth: "100%",
                                                backgroundColor: "transparent",
                                            }}
                                            remarkPlugins={[]}
                                        />
                                    ) : (
                                        <p>No description provided</p>
                                    )}
                                    {/* Images would need to be part of the submission data model */}
                                </div>
                            </ScrollArea>
                        </div>

                        {/* <FeedbackSection matches={formattedFeedbacks} /> */}
                        {/* <ShareModal open={shareModalOpen} onOpenChange={setShareModalOpen} shareUrl={shareUrl} /> */}
                    </div>
                </div>
            </>
        );
    } catch (error) {
        console.error("Error loading insight details:", error);
        notFound();
    }
}
