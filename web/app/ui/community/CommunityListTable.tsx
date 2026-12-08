import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import { formatDateLong } from "@/app/lib/utils";

const CommunityListTable = async ({ data }: { data: any }) => {
  return (
    <div className="">
      <Table>
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-white">
            <TableHead className="pl-16 w-[20%] text-xs font-medium text-ideologiTertiaryGray">
              Initiator
            </TableHead>
            <TableHead className="w-[40%] text-xs font-medium text-ideologiTertiaryGray">
              Bio
            </TableHead>
            <TableHead className="  text-xs font-medium text-ideologiTertiaryGray">
              Insights
            </TableHead>
            <TableHead className=" text-xs font-medium text-ideologiTertiaryGray">
              Date
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item: any) => (
            <TableRow
              key={item.user?.privyId}
              className="hover:bg-gray-50 cursor-pointer"
            >
              <TableCell className="pl-16 py-4 pr-4">
                <Link
                  href={`/profile/${item.user?.username || item.user?.privyId}`}
                >
                  <div className="flex items-celnter space-x-4">
                    <Avatar className="h-10 w-10">
                      <AvatarImage
                        src={
                          item.user?.profilePictureUrl || "/assets/default_profile.svg"
                        }
                        alt={item.user?.username || ""}
                      />
                      <AvatarFallback>
                        {item.user?.username?.charAt(0) || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium">
                        {item.user?.displayName || "Anonymous"}
                      </div>
                      <div className="text-sm text-gray-500">
                        {item.user?.username ? `@${item.user.username}` : ""}
                      </div>
                    </div>
                  </div>
                </Link>
              </TableCell>
              <TableCell className="p-4">
                <div className="text-sm text-gray-500 truncate max-w-md">
                  {item.user?.bio || "No bio available"}
                </div>
              </TableCell>
              <TableCell className="p-4">
                <div className="flex items-center pl-4">
                  {/* <PeopleAltOutlinedIcon className="h-6 w-6 text-blank font-bold" /> */}
                  <span className="font-medium">{item.user?.insights || 0}</span>
                </div>
              </TableCell>

              <TableCell className="p-4">
                <div className="text-sm text-gray-500 font-bold">
                  {formatDateLong(item.createdAt)}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default CommunityListTable;
