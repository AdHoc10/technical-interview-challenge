"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { trpc } from "@/lib/trpc/client";

interface FundingModalProps {
  accountId: number;
  onClose: () => void;
  onSuccess: () => void;
}

type FundingFormData = {
  amount: string;
  fundingType: "card" | "bank";
  accountNumber: string;
  routingNumber?: string;
};

export function FundingModal({ accountId, onClose, onSuccess }: FundingModalProps) {
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FundingFormData>({
    defaultValues: {
      fundingType: "card",
    },
  });

  const fundingType = watch("fundingType");
  const fundAccountMutation = trpc.account.fundAccount.useMutation();

  const onSubmit = async (data: FundingFormData) => {
    setError("");

    try {
      const amount = parseFloat(data.amount);

      await fundAccountMutation.mutateAsync({
        accountId,
        amount,
        fundingSource: {
          type: data.fundingType,
          accountNumber: data.accountNumber,
          routingNumber: data.routingNumber,
        },
      });

      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to fund account");
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Fund Your Account</h3>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Amount</label>
            <div className="mt-1 relative rounded-md shadow-sm">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-500 sm:text-sm">$</span>
              </div>
              <input
                {...register("amount", {
                  required: "Amount is required",
                  validate: (value) => {
                    const trimmed = value.trim();

                    const moneyRegex = /^(?:[1-9]\d*(?:\.\d{1,2})?|0\.\d{1,2}|[1-9]\d*)$/;

                    if (!moneyRegex.test(trimmed)) {
                      return "Enter a valid amount without leading zeros";
                    }

                    const num = parseFloat(trimmed);
                    if (isNaN(num) || num <= 0) {
                      return "Amount must be greater than $0.00";
                    }

                    if (num > 10000) {
                      return "Amount cannot exceed $10,000";
                    }

                    return true;
                  },
                })}
                type="text"
                className="pl-7 block w-full rounded-md border-gray-300 focus:ring-blue-500 focus:border-blue-500 sm:text-sm p-2 border"
                placeholder="0.00"
              />
            </div>
            {errors.amount && <p className="mt-1 text-sm text-red-600">{errors.amount.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Funding Source</label>
            <div className="space-y-2">
              <label className="flex items-center">
                <input {...register("fundingType")} type="radio" value="card" className="mr-2" />
                <span>Credit/Debit Card</span>
              </label>
              <label className="flex items-center">
                <input {...register("fundingType")} type="radio" value="bank" className="mr-2" />
                <span>Bank Account</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              {fundingType === "card" ? "Card Number" : "Account Number"}
            </label>
            <input
              {...register("accountNumber", {
                required: `${fundingType === "card" ? "Card" : "Account"} number is required`,
                validate: (value) => {
                  if (fundingType !== "card") return true;

                  const cleaned = value.replace(/\D/g, ""); // remove spaces/dashes

                  // Length check (ISO standard: 13–19 digits)
                  if (cleaned.length < 13 || cleaned.length > 19) {
                    return "Card number must be between 13 and 19 digits";
                  }

                  // Luhn algorithm check
                  let sum = 0;
                  let shouldDouble = false;

                  for (let i = cleaned.length - 1; i >= 0; i--) {
                    let digit = parseInt(cleaned[i], 10);

                    if (shouldDouble) {
                      digit *= 2;
                      if (digit > 9) digit -= 9;
                    }

                    sum += digit;
                    shouldDouble = !shouldDouble;
                  }

                  if (sum % 10 !== 0) {
                    return "Invalid card number";
                  }

                  // Card type detection
                  const getCardType = (num: string) => {
                    if (/^4/.test(num)) return "Visa";
                    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(num)) return "Mastercard";
                    if (/^3[47]/.test(num)) return "American Express";
                    if (/^(6011|65|64[4-9])/.test(num)) return "Discover";
                    if (/^35(2[89]|[3-8]\d)/.test(num)) return "JCB";
                    if (/^(30[0-5]|36|38)/.test(num)) return "Diners Club";
                    if (/^(62212[6-9]|6221[3-9]\d|622[2-8]\d{2}|6229[01]\d|62292[0-5]|624|625|626|628[2-8])/.test(num))
                      return "UnionPay";
                    return null;
                  };

                  const cardType = getCardType(cleaned);
                  if (!cardType) {
                    return "Unsupported or invalid card type";
                  }

                  return true;
                },
              })}
              type="text"
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
              placeholder={fundingType === "card" ? "1234567812345678" : "123456789"}
            />
            {errors.accountNumber && <p className="mt-1 text-sm text-red-600">{errors.accountNumber.message}</p>}
          </div>

          {fundingType === "bank" && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Routing Number</label>
              <input
                {...register("routingNumber", {
                  validate: (value) => {
                    if (fundingType !== "bank") return true; // Not required for card funding

                    if (!value || value.trim() === "") {
                      return "Routing number is required for bank transfers";
                    }

                    if (!/^\d{9}$/.test(value)) {
                      return "Routing number must be 9 digits";
                    }

                    return true;
                  },
                })}
                type="text"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                placeholder="123456789"
              />
              {errors.routingNumber && <p className="mt-1 text-sm text-red-600">{errors.routingNumber.message}</p>}
            </div>
          )}

          {error && <div className="text-sm text-red-600">{error}</div>}

          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={fundAccountMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {fundAccountMutation.isPending ? "Processing..." : "Fund Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
