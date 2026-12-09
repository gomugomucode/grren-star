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
      return prisma.rfqRequest.create({
        data: {
          name: data.name,
          company: data.company,
          email: data.email,
          phone: data.phone,
          productInterest: data.productInterest,
          quantity: data.quantity,
          message: data.message,
          source: data.source ?? "website_rfq",
          emailStatus: isSmtpConfigured() ? "pending" : "unconfigured",
        },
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
