import Link from "next/link";
import Image from "next/image";

const POSTED_HREF = "/hyperlogues/posted";

const EmptyState = () => {
    return (
        <div className="flex flex-col items-center px-4 py-2">
            <div className="flex items-center gap-2">
                <div className="bg-gray-50 rounded-full p-2">
                    <Image src='/assets/empty.svg' width={20} height={20} alt="" />
                </div>
                <h3 className="text-base font-medium text-gray-900">All Hyperlogues Completed</h3>
            </div>
            <Link
                href={POSTED_HREF}
                className="text-sm font-medium text-blue-600 hover:text-blue-500 transition-colors"
            >
                View completed Hyperlogues →
            </Link>
        </div>
    );
};

export default EmptyState;
