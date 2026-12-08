import Image from "next/image";
import {
  ReadHyperlogue,
  EditHyperlogue,
  EvaluateHyperlogue,
  TestButton,
} from "@/app/ui/hyperlogues/buttons";
import { formatDateToLocal } from "@/app/lib/utils";
import { fetchUserHyperlogues } from "@/app/lib/data";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { notFound } from "next/navigation";

export default async function ActivityHyperlogueTable({
  query,
  currentPage,
}: {
  query: string;
  currentPage: number;
}) {
  const token = (await cookies()).get("privy-token")?.value;
  const payload = await decrypt(token);
  if (!payload.sub) {
    notFound();
  }
  const hyperlogues = await fetchUserHyperlogues(
    payload.sub,
    query,
    currentPage
  );

  return (
    <div className="mt-6 flow-root">
      {/* <pre>{JSON.stringify(hyperlogues, null, 2)}</pre> */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Initiator
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Inquest
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Created
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Evaluation Start
              </th>
              <th scope="col" className="relative px-6 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {hyperlogues?.map((hyperlogue) => (
              <tr key={hyperlogue.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <Image
                        className="h-10 w-10 rounded-full"
                        src={
                          hyperlogue.user?.profilePictureUrl ||
                          "/assets/default_profile.svg"
                        }
                        alt="avatar"
                        width={40}
                        height={40}
                      />
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">
                        {hyperlogue.user?.username || "Anonymous"}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900">
                    {hyperlogue.title}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {/* <div className="text-sm text-gray-500">
                    {formatDateToLocal(hyperlogue.createdAt)}
                  </div> */}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                    {hyperlogue.userId === payload?.sub
                      ? "Creator"
                      : hyperlogue.submissions.length > 0
                        ? "Participant"
                        : "Viewer"}
                  </span>
                </td>

                {/* <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500">
                    {hyperlogue.evaluationStartDate &&
                      formatDateToLocal(hyperlogue.evaluationStartDate)}
                  </div>
                </td> */}

                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                  {hyperlogue.userId !== payload?.sub &&
                    hyperlogue.evaluationPhaseLength &&
                    hyperlogue.evaluationStartDate &&
                    hyperlogue.pairingComplete &&
                    hyperlogue.evalautor &&
                    hyperlogue.evalautor.some(
                      (evaluator) => evaluator.evaluatorId === payload?.sub
                    ) && <EvaluateHyperlogue id={hyperlogue.id} />}
                  <ReadHyperlogue id={hyperlogue.id} />

                  {hyperlogue.userId === payload?.sub && (
                    <EditHyperlogue id={hyperlogue.id} />
                  )}

                  {/* {hyperlogue.status === "draft" && (
                    <EditHyperlogue id={hyperlogue.id} />
                  )} */}
                  {/* <TestButton text="Post Root"></TestButton> */}
                  {/* Not merkleRoot === null, alredy passed the evaluation phase and isPayoutRootPosted  is false then show post root button else
                   */}

                  {/* Please calutated that if passed the evaluation stage and now ready have participates and stuff */}
                  {/* {hyperlogue.userId === payload?.sub &&
                    !hyperlogue.merkleRoot &&
                    !hyperlogue.isPayoutRootPosted && (
                      <CalculateRewardsButton
                        hyperlogueId={hyperlogue.id}
                        merkleRootValue={hyperlogue.merkleRoot}
                        isPayoutRootPosted={hyperlogue.isPayoutRootPosted}
                      />
                    )} */}

                  {/* TESTING PURPOSE */}
                  {/* <CalculateRewardsButton
                    hyperlogueId={hyperlogue.id}
                    merkleRootValue={hyperlogue.merkleRoot}
                    isPayoutRootPosted={hyperlogue.isPayoutRootPosted}
                  /> */}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
