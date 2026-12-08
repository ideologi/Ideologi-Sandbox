"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/app/lib/utils";
import { Copy, Check, Mail } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCsrfHeaders } from "@/app/lib/client/csrf";

type SupportTicket = {
  id: string;
  title: string;
  content: string;
  status: string;
  priority: string;
  category: string;
  createdAt: string;
  userId: string;
  user?: {
    displayName: string | null;
    email: string | null;
  };
};

const priorityColors = {
  low: "bg-gray-100 text-gray-800",
  medium: "bg-blue-100 text-blue-800",
  high: "bg-orange-100 text-orange-800",
  urgent: "bg-red-100 text-red-800",
};

const statusColors = {
  open: "bg-green-100 text-green-800",
  in_progress: "bg-blue-100 text-blue-800",
  resolved: "bg-gray-100 text-gray-800",
  closed: "bg-gray-100 text-gray-800",
};

export default function SupportTicketsTable({
  tickets,
}: {
  tickets: SupportTicket[];
}) {
  const [ticketUpdates, setTicketUpdates] = useState<{ [ticketId: string]: Partial<SupportTicket> }>({});
  const [updating, setUpdating] = useState<string | null>(null);
  const [copying, setCopying] = useState<{ [key: string]: boolean }>({});
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();

  // Get the effective tickets by merging props with local updates
  const effectiveTickets = tickets.map(ticket => ({
    ...ticket,
    ...ticketUpdates[ticket.id]
  }));

  const handleStatusChange = async (ticketId: string, newStatus: string) => {
    setUpdating(ticketId);
    try {
      const response = await fetch(`/api/admin/support-tickets/${ticketId}`, {
        method: 'PATCH',
        headers: {
          ...getCsrfHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error('Failed to update ticket status');
      }

      // Update only the specific ticket's status in our updates map
      setTicketUpdates(currentUpdates => ({
        ...currentUpdates,
        [ticketId]: { ...currentUpdates[ticketId], status: newStatus }
      }));

      // Also update the selectedTicket if it's the one being modified
      if (selectedTicket && selectedTicket.id === ticketId) {
        setSelectedTicket({ ...selectedTicket, status: newStatus });
      }

      toast({
        title: "Status updated",
        description: "Ticket status has been updated successfully",
      });
    } catch (error) {
      console.error('Error updating ticket status:', error);
      toast({
        title: "Error",
        description: "Failed to update ticket status",
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopying(prev => ({ ...prev, [key]: true }));
      toast({
        title: "Copied!",
        description: "Content has been copied to clipboard",
      });
      setTimeout(() => {
        setCopying(prev => ({ ...prev, [key]: false }));
      }, 2000);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const getEmailTemplate = (ticket: SupportTicket) => {
    const template = `Subject: Re: ${ticket.title}

Dear ${ticket.user?.displayName || ticket.user?.email || "User"},

Thank you for reaching out to our support team. I am writing in response to your ticket regarding "${ticket.title}".

Ticket Details:
- Ticket ID: ${ticket.id}
- Category: ${ticket.category}
- Priority: ${ticket.priority}
- Status: ${ticket.status}
- Created: ${formatDate(ticket.createdAt)}

Your message:
${ticket.content}

Best regards,
Support Team`;

    return template;
  };

  return (
    <div className="rounded-md">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[300px] py-4 pl-4">Title</TableHead>
            <TableHead className="py-4">User</TableHead>
            <TableHead className="py-4">Category</TableHead>
            <TableHead className="py-4">Priority</TableHead>
            <TableHead className="py-4">Status</TableHead>
            <TableHead className="py-4">Created</TableHead>
            <TableHead className="py-4">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {effectiveTickets.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="h-24 text-center">
                No support tickets found
              </TableCell>
            </TableRow>
          ) : (
            effectiveTickets.map((ticket) => (
              <TableRow key={ticket.id} className="hover:bg-gray-50">
                <TableCell className="font-medium py-4 pl-4">{ticket.title}</TableCell>
                <TableCell className="py-4">
                  <div className="space-y-1">
                    <div>
                      {ticket.user?.displayName || "Unknown User"}
                    </div>
                    {ticket.user?.email && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{ticket.user?.email}</span>
                        <button
                          onClick={() => copyToClipboard(ticket.user?.email ?? "", `email-${ticket.id}`)}
                          className="hover:text-foreground p-1 rounded-md hover:bg-gray-100"
                        >
                          {copying[`email-${ticket.id}`] ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell className="py-4">{ticket.category}</TableCell>
                <TableCell className="py-4">
                  <Badge
                    className={priorityColors[ticket.priority as keyof typeof priorityColors]}
                  >
                    {ticket.priority}
                  </Badge>
                </TableCell>
                <TableCell className="py-4">
                  <Select
                    value={ticket.status}
                    onValueChange={(value) => handleStatusChange(ticket.id, value)}
                    disabled={updating === ticket.id}
                  >
                    <SelectTrigger className="w-[130px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="py-4">{formatDate(ticket.createdAt)}</TableCell>
                <TableCell className="py-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedTicket(ticket);
                        setDialogOpen(true);
                      }}
                    >
                      View Details
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(getEmailTemplate(ticket), `template-${ticket.id}`)}
                      className="px-2"
                    >
                      {copying[`template-${ticket.id}`] ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Mail className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          {selectedTicket && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedTicket.title}</DialogTitle>
                <DialogDescription>
                  Ticket ID: {selectedTicket.id}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium mb-1">User</h4>
                    <p>
                      {selectedTicket.user?.displayName || "Unknown User"}
                    </p>
                    {selectedTicket.user?.email && (
                      <p className="text-sm text-muted-foreground">
                        {selectedTicket.user.email}
                      </p>
                    )}
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Created</h4>
                    <p>{formatDate(selectedTicket.createdAt)}</p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Category</h4>
                    <p>{selectedTicket.category}</p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Priority</h4>
                    <Badge
                      className={
                        priorityColors[
                        selectedTicket.priority as keyof typeof priorityColors
                        ]
                      }
                    >
                      {selectedTicket.priority}
                    </Badge>
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Status</h4>
                    <Select
                      value={selectedTicket.status}
                      onValueChange={(value) =>
                        handleStatusChange(selectedTicket.id, value)
                      }
                      disabled={updating === selectedTicket.id}
                    >
                      <SelectTrigger className="w-[130px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Message</h4>
                  <div className="bg-gray-50 p-4 rounded-lg whitespace-pre-wrap">
                    {selectedTicket.content}
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      copyToClipboard(
                        getEmailTemplate(selectedTicket),
                        `template-${selectedTicket.id}`
                      )
                    }
                  >
                    {copying[`template-${selectedTicket.id}`] ? (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Mail className="w-4 h-4 mr-2" />
                        Copy Email Template
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
