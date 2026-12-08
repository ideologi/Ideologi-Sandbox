"use client";

import React from "react";
import { useTransaction } from "@/app/hooks/useTransaction";
import TransactionModal from "@/components/transactions/TransactionModal";

type TransactionProviderProps = {
  children: (sendTransaction: ReturnType<typeof useTransaction>['sendTransaction']) => React.ReactNode;
};

export const TransactionProvider: React.FC<TransactionProviderProps> = ({ children }) => {
  const {
    isModalOpen,
    currentStep,
    details,
    sendTransaction,
    handleApprove,
    handleSend,
    handleError,
    closeModal,
  } = useTransaction();

  return (
    <>
      {children(sendTransaction)}
      <TransactionModal
        open={isModalOpen}
        onOpenChange={closeModal}
        step={currentStep}
        details={details}
        onApprove={handleApprove}
        onSend={handleSend}
        onError={handleError}
      />
    </>
  );
};

export default TransactionProvider;
