import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import JobForm from "@/components/jobs/JobForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import prisma from "@/lib/db/prisma";
import { updateJobDescription } from "@/lib/jobs/actions";
import { jobToFormValues } from "@/lib/jobs/job-form";

export const metadata: Metadata = { title: "Sửa tin tuyển dụng" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireRole("RECRUITER");
  const job = await prisma.jobDescription.findFirst({
    where: { id, userId: session.user.id, isPublic: true },
  });
  if (!job) notFound();

  return (
    <div className="flex min-h-full flex-col bg-muted/30">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        <Link href={`/jobs/${id}`} className="text-sm text-primary hover:underline">← Về tin tuyển dụng</Link>
        <Card className="mt-3">
          <CardHeader><CardTitle className="text-primary">Sửa tin tuyển dụng</CardTitle></CardHeader>
          <CardContent>
            <JobForm mode="edit" action={updateJobDescription.bind(null, id)} initial={jobToFormValues(job)} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
