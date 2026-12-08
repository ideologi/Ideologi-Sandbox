import Image from "next/image";
import { ReadHyperlogue } from "@/app/ui/hyperlogues/buttons";
import { formatDateToLocal } from "@/app/lib/utils";
import { fetchPublishedHyperlogues } from "@/app/lib/data";

export default async function MainHyperlogueTable({
  query,
  currentPage,
}: {
  query: string;
  currentPage: number;
}) {
  const hyperlogues = await fetchPublishedHyperlogues(query, currentPage);

  return (
    <div className="mt-6 flow-root inline-block min-w-full align-middle">
      <div className="overflow-x-auto rounded-lg bg-gray-50 p-2 md:pt-0">
        <table className="min-w-full divide-y divide-gray-200  min-w-full text-gray-900 table">
          <thead className="bg-gray-50 rounded-lg text-left text-sm font-normal">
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
                Submission Deadline
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Evaluation Start
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Evaluation Length
              </th>
              <th scope="col" className="relative px-6 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {hyperlogues?.map((hyperlogue) => (
              <tr
                key={hyperlogue.id}
                className="w-full border-b py-3 text-sm last-of-type:border-none [&:first-child>td:first-child]:rounded-tl-lg [&:first-child>td:last-child]:rounded-tr-lg [&:last-child>td:first-child]:rounded-bl-lg [&:last-child>td:last-child]:rounded-br-lg"
              >
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <Image
                        className="h-10 w-10 rounded-full"
                        src={
                          hyperlogue.user?.profilePictureUrl ||
                          "/assets/default_profile.svg"
                        }
                        alt=""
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
                  <div className="text-sm text-gray-500">
                    {/* {formatDateToLocal(hyperlogue.createdAt)} */}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500">
                    {/* {hyperlogue.submissionDeadline
                      ? formatDateToLocal(hyperlogue.submissionDeadline)
                      : "N/A"} */}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500">
                    {/* {hyperlogue.evaluationStartDate
                      ? formatDateToLocal(hyperlogue.evaluationStartDate)
                      : "N/A"} */}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500">
                    {hyperlogue.evaluationPhaseLength
                      ? `${hyperlogue.evaluationPhaseLength} days`
                      : "N/A"}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <ReadHyperlogue id={hyperlogue.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
