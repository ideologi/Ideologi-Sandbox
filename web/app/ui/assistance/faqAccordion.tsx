import * as Accordion from '@radix-ui/react-accordion';
import Image from 'next/image';

export interface FAQItemImage {
    src: string;
    alt: string;
    width: number;
    height: number;
    layout?: 'beside' | 'below';
    textOffsetClass?: string;
    displayWidth?: number;
}

export interface FAQItem {
    question: string;
    paragraphs: string[];
    bullets?: string[];
    image?: FAQItemImage;
}

function FAQBody({ faq, className }: { faq: FAQItem; className: string }) {
    return (
        <div className={`space-y-4 ${className}`}>
            {faq.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
            ))}
            {faq.bullets && faq.bullets.length > 0 ? (
                <ul className="list-disc space-y-2 pl-5">
                    {faq.bullets.map((bullet, index) => (
                        <li key={index}>{bullet}</li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

function FAQImage({ image }: { image: FAQItemImage }) {
    return (
        <Image
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            style={{ maxWidth: image.displayWidth ?? image.width }}
            className="h-auto w-full"
        />
    );
}

interface FAQAccordionProps {
    faqData: FAQItem[];
    bodyClassName?: string;
    indentContent?: boolean;
    boldQuestions?: boolean;
}

export default function FAQAccordion({ faqData, bodyClassName = 'text-gray-600', indentContent = false, boldQuestions = false }: FAQAccordionProps) {
    const triggerClassName = indentContent
        ? "py-4 pr-4 flex w-full items-center text-left group"
        : "py-4 pl-6 flex w-full items-center px-4 text-left group";
    const questionClassNames = `${boldQuestions ? "font-bold" : "font-medium"} text-gray-900${indentContent ? "" : " pl-2"}`;
    const contentClassName = indentContent
        ? "pr-4 pb-8 pt-4 pl-8"
        : "px-4 pb-3 pt-0 pl-16";

    return (
        <Accordion.Root type="single" collapsible className="space-y-0 divide-y divide-gray-200">
            {faqData.map((faq, index) => (
                <Accordion.Item
                    key={index}
                    value={`item-${index}`}
                    className="w-full"
                >
                    <Accordion.Header>
                        <Accordion.Trigger className={triggerClassName}>
                            {indentContent ? null : <div className="h-5 w-5 shrink-0" />}
                            <span className={questionClassNames}>{faq.question}</span>
                            <div className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200 ease-in-out ml-auto relative">
                                <Image
                                    src="/assets/plus.svg"
                                    alt="Expand"
                                    width={20}
                                    height={20}
                                    className="absolute inset-0 group-data-[state=closed]:block group-data-[state=open]:hidden"
                                />
                                <Image
                                    src="/assets/minus.svg"
                                    alt="Collapse"
                                    width={20}
                                    height={20}
                                    className="absolute inset-0 group-data-[state=closed]:hidden group-data-[state=open]:block"
                                />
                            </div>
                        </Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Content className={contentClassName}>
                        {!faq.image ? (
                            <FAQBody faq={faq} className={bodyClassName} />
                        ) : faq.image.layout === 'below' ? (
                            <div className="space-y-6">
                                <FAQBody faq={faq} className={bodyClassName} />
                                <FAQImage image={faq.image} />
                            </div>
                        ) : (
                            <div className="grid gap-6 md:grid-cols-2 md:items-start">
                                <div className={faq.image.textOffsetClass ?? ''}>
                                    <FAQBody faq={faq} className={bodyClassName} />
                                </div>
                                <FAQImage image={faq.image} />
                            </div>
                        )}
                    </Accordion.Content>
                </Accordion.Item>
            ))}
        </Accordion.Root>
    );
}
