import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const InitiatorTable = ({ data }: { data: any }) => {
  return (
    <Card>
      <Table className="">
        <TableHeader>
          <TableRow>
            <TableHead>Initiator</TableHead>
            <TableHead>Inquest</TableHead>
            <TableHead>Participants</TableHead>
            <TableHead>Rewards</TableHead>
            <TableHead>Submission Deadline</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item: any, index: number) => (
            <TableRow key={index}>
              <TableCell className="font-medium">
                <div className="flex items-center space-x-3">
                  <Avatar>
                    <AvatarImage src={item.avatar} alt={item.name} />
                    <AvatarFallback>{item.name[0]}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div>{item.name}</div>
                    {item.username && (
                      <div className="text-sm text-gray-500">
                        {item.username}
                      </div>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div>{item.title}</div>
                {item.description && (
                  <div className="text-sm text-gray-500">
                    {item.description}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{item.participants}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{item.crowdfund}</Badge>
              </TableCell>
              <TableCell>
                <span className="text-red-500">{item.deadline}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
};

export default InitiatorTable;
