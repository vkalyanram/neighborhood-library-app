"use client";
import Link from "next/link";
import { BookOpen, Users, ArrowLeftRight, AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { booksApi, membersApi, loansApi } from "@/lib/api";

function StatCard({
  href,
  icon: Icon,
  label,
  description,
  stat,
  statLabel,
  warn,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  description: string;
  stat?: number;
  statLabel?: string;
  warn?: boolean;
}) {
  return (
    <Link
      href={href}
      className="bg-white rounded-2xl shadow-sm p-8 hover:shadow-md transition-shadow border border-gray-100 flex flex-col items-center gap-3 group"
    >
      <Icon size={40} className="text-indigo-500 group-hover:text-indigo-600 transition-colors" />
      <span className="font-semibold text-xl text-gray-800">{label}</span>
      <span className="text-gray-400 text-sm text-center">{description}</span>
      {stat !== undefined && (
        <span
          className={`mt-1 text-2xl font-bold ${
            warn && stat > 0 ? "text-red-500" : "text-indigo-600"
          }`}
        >
          {stat}
          {warn && stat > 0 && (
            <AlertTriangle size={18} className="inline ml-1 text-red-500" />
          )}
          {statLabel && (
            <span className="text-sm font-normal text-gray-400 ml-1">{statLabel}</span>
          )}
        </span>
      )}
    </Link>
  );
}

export default function Home() {
  const { data: books } = useQuery({
    queryKey: ["books"],
    queryFn: () => booksApi.list(),
  });

  const { data: members } = useQuery({
    queryKey: ["members"],
    queryFn: () => membersApi.list(),
  });

  const { data: overdueLoans } = useQuery({
    queryKey: ["loans", "overdue"],
    queryFn: () => loansApi.list({ overdue_only: true }),
  });

  const { data: activeLoans } = useQuery({
    queryKey: ["loans", "active"],
    queryFn: () => loansApi.list({ active_only: true }),
  });

  return (
    <div className="text-center py-8">
      <h1 className="text-4xl font-bold text-indigo-700 mb-3">Neighborhood Library</h1>
      <p className="text-gray-400 mb-12 text-lg">
        Manage your library's books, members, and loans in one place.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto">
        <StatCard
          href="/books"
          icon={BookOpen}
          label="Books"
          description="Add, update & search books"
          stat={books?.length}
          statLabel="total"
        />
        <StatCard
          href="/members"
          icon={Users}
          label="Members"
          description="Manage library members"
          stat={members?.filter((m) => m.is_active).length}
          statLabel="active"
        />
        <StatCard
          href="/loans"
          icon={ArrowLeftRight}
          label="Loans"
          description="Borrow & return books"
          stat={overdueLoans !== undefined ? overdueLoans.length : activeLoans?.length}
          statLabel={overdueLoans && overdueLoans.length > 0 ? "overdue" : "active"}
          warn={!!overdueLoans && overdueLoans.length > 0}
        />
      </div>

      {overdueLoans && overdueLoans.length > 0 && (
        <div className="mt-8 max-w-md mx-auto bg-red-50 border border-red-200 rounded-xl px-5 py-3 flex items-center gap-2 text-red-700 text-sm">
          <AlertTriangle size={16} className="shrink-0" />
          <span>
            <strong>{overdueLoans.length}</strong> loan{overdueLoans.length !== 1 ? "s are" : " is"} overdue.{" "}
            <Link href="/loans?filter=overdue" className="underline font-medium">
              View now →
            </Link>
          </span>
        </div>
      )}
    </div>
  );
}
