"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { ALLOWED_FILE_SIZE, R2_BUCKET_URL } from "@/app/lib/constants";
import { getCsrfHeaders } from "../lib/client/csrf";

interface UseImageUploadProps {
  defaultImage?: string;
}

export function useImageUpload({
  defaultImage = "/assets/default_profile.svg",
}: UseImageUploadProps) {
  const { toast } = useToast();
  const [preview, setPreview] = useState(defaultImage);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);

  const uploadImage = async (file: File): Promise<string | null> => {
    if (file.size > ALLOWED_FILE_SIZE) {
      toast({
        title: "File is too big",
        variant: "destructive",
      });
      return null;
    }

    try {
      const filename = `${Date.now()}-${file.name}`;
      const response = await fetch(
        `/api/upload-image?filename=${encodeURIComponent(filename)}`,
        {
          headers: {
            ...getCsrfHeaders(),
          },
          method: "PUT",
        }
      );

      if (!response.ok) throw new Error("Failed to get signed URL");

      const { url } = await response.json();
      const uploadResponse = await fetch(url, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type,
          ...getCsrfHeaders(),
        },
      });

      if (!uploadResponse.ok) throw new Error("Failed to upload file");

      const newImageUrl = `${R2_BUCKET_URL}/${filename}`;
      setUploadedImageUrl(newImageUrl);
      setPreview(URL.createObjectURL(file));

      return newImageUrl;
    } catch (error) {
      console.error("Error uploading file:", error);
      toast({
        title: "Error",
        description: "Failed to upload image. Please try again.",
        variant: "destructive",
      });
      return null;
    }
  };

  return {
    preview,
    uploadedImageUrl,
    setPreview,
    uploadImage,
  };
}
