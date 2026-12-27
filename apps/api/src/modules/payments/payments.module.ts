import { Module } from "@nestjs/common";
import {
  BusinessPaymentsController,
  FinancePaymentsController,
  PaymentsWebhookController,
  WorkerPaymentsController,
} from "./payments.controller";
import { PAYMENT_PROVIDER } from "./payment-provider";
import { PaymentsService } from "./payments.service";
import { RazorpayProvider } from "./razorpay.provider";
import { LedgerService } from "./ledger.service";

@Module({
  controllers: [
    BusinessPaymentsController,
    WorkerPaymentsController,
    FinancePaymentsController,
    PaymentsWebhookController,
  ],
  providers: [
    LedgerService,
    { provide: PAYMENT_PROVIDER, useClass: RazorpayProvider },
    PaymentsService,
  ],
  exports: [LedgerService, PaymentsService],
})
export class PaymentsModule {}
