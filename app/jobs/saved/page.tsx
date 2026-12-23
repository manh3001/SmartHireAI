import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import prisma from "@/lib/db/prisma";
import Navbar from "@/components/Navbar";
import SavedJobsList from "@/components/jobs/SavedJobsList";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SavedJobsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "CANDIDATE") redirect("/jobs");

  const saved = await prisma.savedJob.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      note: true,
      job: {
        select: {
          id: true, title: true, company: true,
          location: true, employmentType: true, experienceLevel: true, skills: true,
          salaryMin: true, salaryMax: true, salaryNegotiable: true,
        },
      },
    },
  });

  return (
    <div className="flex min-h-full flex-col bg-muted/20">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 p-6">
        <Link href="/jobs" className="text-sm text-primary hover:underline">← Về danh sách việc</Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold text-foreground">Tin đã lưu</h1>
        {saved.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="h-10 w-10" />}
            title="Chưa lưu tin nào"
            description="Lưu tin yêu thích để xem lại sau."
            action={
              <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Tìm việc ngay →
              </Link>
            }
          />
        ) : (
          <SavedJobsList items={saved} />
        )}
      </main>
    </div>
  );
}
