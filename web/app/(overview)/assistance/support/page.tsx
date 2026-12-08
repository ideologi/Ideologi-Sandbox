import { Suspense } from "react";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { Skeleton } from "@/components/ui/skeleton";
import AssistanceStageNav from "@/app/ui/assistance/assistanceStageNav";
import SupportTicketForm from "@/app/ui/assistance/SupportTicketForm";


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
                    <h1 className="text-xl text-gray-900 mb-4 font-bold">Support</h1>
                    <p className="text-gray-600 mb-8">
                        Got a question? Check the FAQ tab (above) or fill out the support form below.
                    </p>
                    <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
                        <SupportTicketForm />
                    </Suspense>
                </div>
            </div>
        </div>
    );
}