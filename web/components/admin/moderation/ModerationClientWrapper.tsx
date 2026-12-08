"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { DataTable } from "./data-table";
import { ActionCell } from "./action-cell";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import {
  FlagStatus,
  canApplyDecision,
  type ModerationDecision,
  type ModerationReport,
} from "@/app/lib/types/moderation";

interface ModerationClientWrapperProps {
  reports: ModerationReport[];
  initialReportId?: string | null;
}

const STATUS_CLASS: Record<string, string> = {
  [FlagStatus.PENDING]: "text-yellow-600",
  [FlagStatus.ISSUE_CONFIRMED]: "text-red-600",
  [FlagStatus.ISSUE_DENIED]: "text-gray-600",
  [FlagStatus.RETRACTED]: "text-gray-600",
};

const truncateText = (text: string | null | undefined, maxLength: number) => {
  if (!text) return "";
  return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
};

const ENDED_HYPERLOGUE_STATUSES: string[] = [
  HyperlogueStatus.CANCELLED,
  HyperlogueStatus.REFUNDED,
  HyperlogueStatus.REJECTED,
];

const isHyperlogueEnded = (report: ModerationReport) =>
  report.hyperlogueStatus !== null && ENDED_HYPERLOGUE_STATUSES.includes(report.hyperlogueStatus);

const isInsightReport = (report: ModerationReport) => report.flaggedInsightId !== null;

const reportedModerationStatus = (report: ModerationReport) =>
  isInsightReport(report) ? report.insightModerationStatus : report.hyperlogueModerationStatus;

export default function ModerationClientWrapper({ reports, initialReportId }: ModerationClientWrapperProps) {
  const router = useRouter();
  const openedReport = useRef(false);
  const [selectedReport, setSelectedReport] = useState<ModerationReport | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDecision, setPendingDecision] = useState<ModerationDecision | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const openDetails = (report: ModerationReport) => {
    setSelectedReport(report);
    setDecisionError(null);
    setDialogOpen(true);
  };

  useEffect(() => {
    if (openedReport.current || !initialReportId) return;
    const match = reports.find((report) => report.id === initialReportId);
    if (!match) return;
    openedReport.current = true;
    setSelectedReport(match);
    setDecisionError(null);
    setDialogOpen(true);
  }, [initialReportId, reports]);

  const submitDecision = async (report: ModerationReport, decision: ModerationDecision) => {
    setPendingDecision(decision);
    setDecisionError(null);
    try {
      const response = await fetch("/api/admin/moderate-flag", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ flagId: report.id, action: decision }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setDecisionError(data?.error || "Failed to save the decision");
        return;
      }

      setDialogOpen(false);
      router.refresh();
    } catch (error) {
      console.error("Failed to save moderation decision:", error);
      setDecisionError("Failed to save the decision");
    } finally {
      setPendingDecision(null);
    }
  };

  const columns: ColumnDef<ModerationReport, any>[] = [
    {
      header: "Reported",
      id: "target",
      cell: ({ row }) => (isInsightReport(row.original) ? "Insight" : "Hyperlogue"),
    },
    { header: "Hyperlogue ID", accessorKey: "hyperlogueId" },
    {
      header: "Title",
      accessorKey: "hyperlogueTitle",
      cell: ({ row }) => (
        <span className="font-medium">{truncateText(row.original.hyperlogueTitle, 30)}</span>
      ),
    },
    {
      header: "Insight Title",
      accessorKey: "insightTitle",
      cell: ({ row }) => {
        if (!isInsightReport(row.original)) return "No flagged insight";
        return <span className="font-medium">{truncateText(row.original.insightTitle, 30)}</span>;
      },
    },
    {
      header: "Created At",
      accessorKey: "createdAt",
      cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
    },
    { header: "Reason", accessorKey: "reason" },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        const status = row.original.status ?? "";
        return <span className={STATUS_CLASS[status] ?? ""}>{status}</span>;
      },
    },
    {
      header: "Moderation Status",
      id: "moderationStatus",
      cell: ({ row }) => reportedModerationStatus(row.original) ?? "None",
    },
    {
      header: "Hyperlogue Status",
      id: "hyperlogueStatus",
      cell: ({ row }) => (
        <span className={isHyperlogueEnded(row.original) ? "text-gray-600" : ""}>
          {row.original.hyperlogueStatus ?? "Unknown"}
        </span>
      ),
    },
    {
      header: "Actions",
      cell: ({ row }) => <ActionCell row={row} onOpenDetails={openDetails} />,
    },
  ];

  const filteredAndSortedData = useMemo(() => {
    const searchLower = searchQuery.toLowerCase();
    let result = reports.filter((report) => {
      if (!searchQuery) return true;
      return [
        report.hyperlogueId,
        report.hyperlogueTitle,
        report.hyperlogueDescription,
        report.insightTitle,
        report.insightDescription,
        report.reason,
        report.status,
      ].some((value) => value?.toLowerCase().includes(searchLower));
    });

    if (statusFilter !== "all") {
      result = result.filter((report) => report.status === statusFilter);
    }

    const direction = sortOrder === "asc" ? 1 : -1;
    return [...result].sort((a, b) => {
      const endedOrder = Number(isHyperlogueEnded(a)) - Number(isHyperlogueEnded(b));
      if (endedOrder !== 0) return endedOrder;

      switch (sortBy) {
        case "hyperlogueTitle":
          return direction * (a.hyperlogueTitle ?? "").localeCompare(b.hyperlogueTitle ?? "");
        case "status":
          return direction * (a.status ?? "").localeCompare(b.status ?? "");
        case "reason":
          return direction * (a.reason ?? "").localeCompare(b.reason ?? "");
        default:
          return direction * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      }
    });
  }, [reports, searchQuery, statusFilter, sortBy, sortOrder]);

  const canConfirm = selectedReport ? canApplyDecision(selectedReport.status, "confirm") : false;
  const canDeny = selectedReport ? canApplyDecision(selectedReport.status, "deny") : false;

  return (
    <>
      <div className="space-y-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Label htmlFor="moderation-search" className="text-sm mb-1 block">Search</Label>
            <Input
              id="moderation-search"
              placeholder="Search hyperlogues..."
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="status-filter" className="text-sm mb-1 block">Status Filter</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="status-filter">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value={FlagStatus.PENDING}>Pending</SelectItem>
                <SelectItem value={FlagStatus.ISSUE_CONFIRMED}>Issue Confirmed</SelectItem>
                <SelectItem value={FlagStatus.ISSUE_DENIED}>Issue Denied</SelectItem>
                <SelectItem value={FlagStatus.RETRACTED}>Retracted</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="sort-by" className="text-sm mb-1 block">Sort By</Label>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger id="sort-by">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">Date Created</SelectItem>
                <SelectItem value="hyperlogueTitle">Hyperlogue Title</SelectItem>
                <SelectItem value="status">Status</SelectItem>
                <SelectItem value="reason">Reason</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="sort-order" className="text-sm mb-1 block">Sort Order</Label>
            <Select value={sortOrder} onValueChange={(value) => setSortOrder(value as "asc" | "desc")}>
              <SelectTrigger id="sort-order">
                <SelectValue placeholder="Sort order" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Ascending</SelectItem>
                <SelectItem value="desc">Descending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <DataTable columns={columns} data={filteredAndSortedData} onRowClick={openDetails} />

      {selectedReport && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
            <div className="flex flex-col space-y-4">
              <h2 className="text-xl font-bold">Flag Details</h2>

              <Card>
                <CardContent className="pt-6">
                  <div className="grid gap-2">
                    <div>
                      <p className="text-sm font-medium">Flag ID</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.id}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Reported</p>
                      <p className="text-sm text-muted-foreground">
                        {isInsightReport(selectedReport) ? "Insight" : "Hyperlogue"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Hyperlogue ID</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.hyperlogueId}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Hyperlogue Title</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.hyperlogueTitle || "No title available"}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Hyperlogue Status</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.hyperlogueStatus ?? "Unknown"}</p>
                    </div>
                    {selectedReport.hyperlogueDescription && (
                      <div>
                        <p className="text-sm font-medium">Hyperlogue Details</p>
                        <div className="text-sm text-muted-foreground">
                          <MarkdownRenderer source={selectedReport.hyperlogueDescription} />
                        </div>
                      </div>
                    )}
                    {isInsightReport(selectedReport) && (
                      <>
                        <div>
                          <p className="text-sm font-medium">Flagged Insight ID</p>
                          <p className="text-sm text-muted-foreground">{selectedReport.flaggedInsightId}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium">Insight Title</p>
                          <p className="text-sm text-muted-foreground">{selectedReport.insightTitle || "No insight title available"}</p>
                        </div>
                        {selectedReport.insightDescription && (
                          <div>
                            <p className="text-sm font-medium">Insight Details</p>
                            <div className="text-sm text-muted-foreground">
                              <MarkdownRenderer source={selectedReport.insightDescription} />
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    <div>
                      <p className="text-sm font-medium">Flagged By</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.userId}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Reason</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.reason || "No reason provided"}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Current Status</p>
                      <p className="text-sm text-muted-foreground">{selectedReport.status}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Moderation Status</p>
                      <p className="text-sm text-muted-foreground">{reportedModerationStatus(selectedReport) ?? "None"}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Created At</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(selectedReport.createdAt), "PPpp")}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {decisionError && (
                <p className="text-sm text-red-600">{decisionError}</p>
              )}

              <div className="flex justify-end gap-2 mt-4">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Close
                </Button>
                {canDeny && (
                  <Button
                    variant="outline"
                    disabled={pendingDecision !== null}
                    onClick={() => submitDecision(selectedReport, "deny")}
                  >
                    {pendingDecision === "deny" ? "Processing..." : "Deny"}
                  </Button>
                )}
                {canConfirm && (
                  <Button
                    variant="destructive"
                    disabled={pendingDecision !== null}
                    onClick={() => submitDecision(selectedReport, "confirm")}
                  >
                    {pendingDecision === "confirm" ? "Processing..." : "Confirm violation"}
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
