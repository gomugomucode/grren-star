import { buildCreationActivity } from "@/lib/enquiry-activity";
import { isSmtpConfigured, sendRfqNotification } from "@/lib/mail";
import { getPrismaClient } from "@/lib/prisma";
import { handlePublicSubmission } from "@/lib/submissions";
import { RfqSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return handlePublicSubmission({
    request,
    namespace: "rfq",
    schema: RfqSchema,
    recordKey: "rfq",
    getFingerprintParts: (data) => [
      data.email,
      data.company.toLowerCase(),
      data.productInterest.toLowerCase(),
      String(data.quantity),
      data.message,
    ],
    persistRecord: async (data) => {
      const prisma = getPrismaClient();
      if (!prisma) {
        throw new Error("Database client is not configured.");
      }

      return prisma.$transaction(async (tx) => {
        const resolvedSource = data.source ?? "website_rfq";
        const rfq = await tx.rfqRequest.create({
          data: {
            name: data.name,
            company: data.company,
            email: data.email,
            phone: data.phone,
            productInterest: data.productInterest,
            quantity: data.quantity,
            message: data.message,
            source: resolvedSource,
            emailStatus: isSmtpConfigured() ? "pending" : "unconfigured",
          },
          select: {
            id: true,
            name: true,
            company: true,
            email: true,
            phone: true,
            productInterest: true,
            quantity: true,
            message: true,
            status: true,
            source: true,
            emailDelivered: true,
            emailStatus: true,
            createdAt: true,
          },
        });

        await tx.enquiryActivity.create({
          data: buildCreationActivity({
            entityType: "RFQ",
            recordId: rfq.id,
            source: resolvedSource,
          }),
        });

        return rfq;
      });
    },
    updateDeliveryStatus: async (id, delivery) => {
      const prisma = getPrismaClient();
      if (!prisma) return;
      await prisma.rfqRequest.update({
        where: { id },
        data: {
          emailDelivered: delivery.emailDelivered,
          emailStatus: delivery.emailStatus,
          emailError: delivery.emailError,
        },
      });
    },
    sendEmail: (data) =>
      sendRfqNotification({
        name: data.name,
        company: data.company,
        email: data.email,
        phone: data.phone,
        productInterest: data.productInterest,
        quantity: data.quantity,
        message: data.message,
      }),
  });
}
