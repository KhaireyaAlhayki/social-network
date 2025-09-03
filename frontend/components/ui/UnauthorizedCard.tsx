"use client";
import Link from "next/link";
import { Lock, LogIn, ArrowLeft } from "lucide-react";

interface UnauthorizedCardProps {
  loginHref?: string;
  homeHref?: string;
  title?: string;
  description?: string;
}

export default function UnauthorizedCard({
  loginHref = "/login",
  homeHref = "/",
  title = "You need to be logged in to view this page.",
  description = "Please log in to continue. If you believe this is a mistake, try going back or return to the homepage.",
}: UnauthorizedCardProps) {
  return (
    <main className="min-h-[70vh] flex items-center justify-center py-12 px-4">
      <section className="relative w-full max-w-2xl">
        <div className="card card-creative p-10 text-center relative overflow-hidden">
          {/* Decorative gradients inside the card for consistency */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-gradient-to-br from-warning-100/20 to-primary-100/20 rounded-full blur-xl"></div>

          <div className="relative z-10">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-glow-lg flex items-center justify-center mb-6">
              <Lock className="w-10 h-10 text-white" />
            </div>

            <p className="text-sm tracking-widest text-muted">ERROR 401</p>
            <h1 className="mt-2 text-4xl font-display font-bold gradient-text">{title}</h1>
            <p className="mt-4 text-base text-muted max-w-xl mx-auto">{description}</p>

            <div className="mt-8 flex items-center justify-center gap-3">
              <Link href={loginHref} className="btn btn-primary hover-glow inline-flex items-center gap-2">
                <LogIn className="w-4 h-4" />
                Go to Login
              </Link>
              <button
                type="button"
                onClick={() => typeof window !== "undefined" && window.history.back()}
                className="btn btn-outline inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Go Back
              </button>
              <Link href={homeHref} className="btn btn-ghost inline-flex items-center gap-2">
                Home
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
