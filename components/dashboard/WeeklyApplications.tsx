import { getWeeklyApplications } from "@/lib/dashboard/weekly-applications-data";
import WeeklyApplicationsChart from "./WeeklyApplicationsChart";

export default async function WeeklyApplications({ userId }: { userId: string }) {
  return <WeeklyApplicationsChart data={await getWeeklyApplications(userId)} />;
}
