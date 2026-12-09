import { sendLeadNotification } from "@/lib/mail";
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
      return prisma.lead.create({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          businessType: data.businessType,
          message: data.message,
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
