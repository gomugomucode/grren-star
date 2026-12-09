import { buildCreationActivity } from "@/lib/enquiry-activity";
import { isSmtpConfigured, sendLeadNotification } from "@/lib/mail";
import { getPrismaClient } from "@/lib/prisma";
import { handlePublicSubmission } from "@/lib/submissions";
import { LeadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return handlePublicSubmission({
    request,
    namespace: "leads",
    schema: LeadSchema,
    recordKey: "lead",
    getFingerprintParts: (data) => [
      data.email,
      data.businessType.toLowerCase(),
      data.message,
    ],
    persistRecord: async (data) => {
      const prisma = getPrismaClient();
      if (!prisma) {
        throw new Error("Database client is not configured.");
      }

      return prisma.$transaction(async (tx) => {
        const resolvedSource = data.source ?? "website_contact";
        const lead = await tx.lead.create({
          data: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            businessType: data.businessType,
            message: data.message,
            source: resolvedSource,
            emailStatus: isSmtpConfigured() ? "pending" : "unconfigured",
          },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            businessType: true,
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
            entityType: "LEAD",
            recordId: lead.id,
            source: resolvedSource,
          }),
        });

        return lead;
      });
    },
    updateDeliveryStatus: async (id, delivery) => {
      const prisma = getPrismaClient();
      if (!prisma) return;
      await prisma.lead.update({
        where: { id },
        data: {
          emailDelivered: delivery.emailDelivered,
          emailStatus: delivery.emailStatus,
          emailError: delivery.emailError,
        },
      });
    },
    sendEmail: (data) =>
      sendLeadNotification({
        name: data.name,
        email: data.email,
        phone: data.phone,
        businessType: data.businessType,
        message: data.message,
      }),
  });
}
