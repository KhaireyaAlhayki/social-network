"use client";
import Link from "next/link";
import React from "react";

export interface NavTabProps {
  label: string;
  Icon: React.ComponentType<any>;
  active: boolean;
  activeClass: string;
  hoverClass: string;
  href?: string; // optional: when provided, uses Link for client-side navigation
  onClick?: () => void; // fallback when no href provided
}

const NavTab: React.FC<NavTabProps> = ({
  label,
  Icon,
  active,
  activeClass,
  hoverClass,
  href,
  onClick,
}) => {
  const cls = `nav-link-creative group transition-all duration-300 ${active ? activeClass : hoverClass}`;

  const content = (
    <>
      <Icon className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
      <span className="group-hover:scale-105 transition-transform duration-300">{label}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} prefetch className={cls} aria-label={label} onClick={onClick}>
        {content}
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={cls} aria-label={label}>
      {content}
    </button>
  );
};

export default NavTab;
