type LegalDocumentProps = {
  title: string;
  lastUpdated: string;
  children: React.ReactNode;
};

// Scoped typography for the legal prose. Avoids a typography plugin dependency
// by styling the standard elements the pages emit (headings, paragraphs, lists,
// links, tables) with the app's gray palette.
const PROSE = [
  "text-[#4B5563]",
  "[&>:first-child]:mt-0",
  "[&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#111827]",
  "[&_h3]:mt-6 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-[#111827]",
  "[&_p]:mt-4 [&_p]:leading-7",
  "[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6",
  "[&_li>ul]:mt-2",
  "[&_li]:leading-7",
  "[&_a]:font-medium [&_a]:text-[#111827] [&_a]:underline [&_a]:underline-offset-2 [&_a]:break-words",
  "[&_strong]:font-semibold [&_strong]:text-[#111827]",
  "[&_table]:mt-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:border [&_th]:border-gray-300 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-[#111827]",
  "[&_td]:border [&_td]:border-gray-300 [&_td]:p-2 [&_td]:align-top",
].join(" ");

export default function LegalDocument({
  title,
  lastUpdated,
  children,
}: LegalDocumentProps) {
  return (
    <article>
      <h1 className="text-3xl font-semibold text-[#111827]">{title}</h1>
      <p className="mt-2 text-sm text-[#4B5563]">{lastUpdated}</p>
      <div className={`mt-8 ${PROSE}`}>{children}</div>
    </article>
  );
}
