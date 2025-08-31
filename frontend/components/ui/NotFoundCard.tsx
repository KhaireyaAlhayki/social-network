"use client";
import Link from "next/link";
import { SearchX, Home, ArrowLeft } from "lucide-react";

interface NotFoundCardProps {
  homeHref?: string;
  title?: string;
  description?: string;
}

export default function NotFoundCard({
  homeHref = "/",
  title = "This page could not be found.",
  description = "The link may be broken or the page may have been removed. Please check the URL or go back to the homepage.",
}: NotFoundCardProps) {
  return (
    <main className="min-h-[70vh] flex items-center justify-center py-12 px-4">
      <section className="relative w-full max-w-2xl">
        <div className="card card-creative p-10 text-center relative overflow-hidden">
          {/* Decorative gradients inside the card for consistency */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-gradient-to-br from-success-100/20 to-warning-100/20 rounded-full blur-xl"></div>

          <div className="relative z-10">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-glow-lg flex items-center justify-center mb-6">
              <SearchX className="w-10 h-10 text-white" />
            </div>

            <p className="text-sm tracking-widest text-muted">ERROR 404</p>
            <h1 className="mt-2 text-4xl font-display font-bold gradient-text">{title}</h1>
            <p className="mt-4 text-base text-muted max-w-xl mx-auto">{description}</p>

            <div className="mt-8 flex items-center justify-center gap-3">
              <Link href={homeHref} className="btn btn-primary hover-glow inline-flex items-center gap-2">
                <Home className="w-4 h-4" />
                Go to Home
              </Link>
              <button
                type="button"
                onClick={() => typeof window !== "undefined" && window.history.back()}
                className="btn btn-outline inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Go Back
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
