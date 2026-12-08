"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import RichTextEditor from "@/components/editor/RichTextEditor";
import {getCsrfHeaders} from "@/app/lib/client/csrf";

const categories = [
  { value: "general", label: "General Inquiry" },
  { value: "technical", label: "Technical Issue" },
  { value: "billing", label: "Billing Question" },
  { value: "feature", label: "Feature Request" },
  { value: "bug", label: "Bug Report" },
];

const priorities = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export default function SupportTicketForm() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("medium");
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !category || !content) {
      setShowErrors(true);
      toast({
        title: "Missing Fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setShowErrors(false);

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/support/tickets", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          category,
          priority,
          content,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit ticket");
      }

      toast({
        title: "Success",
        description: "Your support ticket has been submitted",
      });

      // Reset form
      setTitle("");
      setCategory("");
      setPriority("medium");
      setContent("");
      setShowErrors(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to submit support ticket. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl p-6 space-y-6 bg-white border border-gray-200 rounded-lg shadow-sm">
      <div className="space-y-2">
        <label htmlFor="title" className="block text-sm font-medium text-gray-700">
          Title
        </label>
        <Input
          id="title"
          type="text"
          placeholder="Enter ticket title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500"
          required
        />
      </div>

      <div className="flex gap-4">
        <div className="flex-1 space-y-2">
          <label htmlFor="category" className="block text-sm font-medium text-gray-700">
            Category
          </label>
          <Select value={category} onValueChange={setCategory} required>
            <SelectTrigger id="category" className="w-full border-gray-300">
              <SelectValue placeholder="Select Category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 space-y-2">
          <label htmlFor="priority" className="block text-sm font-medium text-gray-700">
            Priority
          </label>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger id="priority" className="w-full border-gray-300">
              <SelectValue placeholder="Select Priority" />
            </SelectTrigger>
            <SelectContent>
              {priorities.map((pri) => (
                <SelectItem key={pri.value} value={pri.value}>
                  {pri.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="content" className="block text-sm font-medium text-gray-700">
          Description {showErrors && !content && <span className="text-red-500">*</span>}
        </label>
        <div className={`rounded-lg overflow-hidden ${showErrors && !content ? 'ring-2 ring-red-500' : ''}`}>
          <RichTextEditor
            value={content}
            onChange={(value) => setContent(value)}
            className="min-h-[200px]"
            title="Ticket Description"
          />
        </div>
        {showErrors && !content && (
          <p className="text-sm text-red-500">Please enter a ticket description</p>
        )}
      </div>

      <Button
        type="submit"
        className="w-full bg-black hover:bg-black/70 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        disabled={isSubmitting}
      >
        {isSubmitting ? "Submitting..." : "Submit Ticket"}
      </Button>
    </form>
  );
}
