"use client";
import React from "react";
import { Home, Users, User as UserIcon } from "lucide-react";
import { LABELS, ROUTES, TabKey } from "../../../lib/constants";
import NavTab from "../../../components/NavTab";

interface DashboardTabsProps {
  selected: TabKey;
  onSelectHome: () => void;
  onSelectPeople: () => void;
  onSelectGroups: () => void;
  onSelectProfile: () => void;
}

const DashboardTabs: React.FC<DashboardTabsProps> = ({
  selected,
  onSelectHome,
  onSelectPeople,
  onSelectGroups,
  onSelectProfile,
}) => {
  // Config map for tabs to avoid hardcoded markup
  const colorClasses: Record<TabKey, { active: string; hover: string }> = {
    home: {
      active: "nav-link-active bg-gradient-to-r from-primary-50/90 to-secondary-50/90 text-primary-700 border-primary-300 shadow-soft",
      hover: "hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 hover:text-primary-600 hover:border-primary-200",
    },
    people: {
      active: "nav-link-active bg-gradient-to-r from-primary-50/90 to-secondary-50/90 text-primary-700 border-primary-300 shadow-soft",
      hover: "hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 hover:text-primary-600 hover:border-primary-200",
    },
    groups: {
      active: "nav-link-active bg-gradient-to-r from-secondary-50/90 to-primary-50/90 text-secondary-700 border-secondary-300 shadow-soft",
      hover: "hover:bg-gradient-to-r hover:from-secondary-50/50 hover:to-primary-50/50 hover:text-secondary-600 hover:border-secondary-200",
    },
    profile: {
      active: "nav-link-active bg-gradient-to-r from-success-50/90 to-warning-50/90 text-success-700 border-success-300 shadow-soft",
      hover: "hover:bg-gradient-to-r hover:from-success-50/50 hover:to-warning-50/50 hover:text-success-600 hover:border-success-200",
    },
  };

  // Use onClick handlers with useDashboardNav's pushState to update URL without a Next.js route change
  const tabs: Array<{ key: TabKey; label: string; Icon: React.ComponentType<any>; onClick: () => void; href?: string }> = [
    { key: "home", label: LABELS.home, Icon: Home, onClick: onSelectHome },
    { key: "people", label: LABELS.people, Icon: Users, onClick: onSelectPeople },
    { key: "groups", label: LABELS.groups, Icon: Users, onClick: onSelectGroups },
    { key: "profile", label: LABELS.profile, Icon: UserIcon, onClick: onSelectProfile },
  ];

  return (
    <>
    <nav className="backdrop-blur-custom border-b border-neutral-200/50 fixed top-16 inset-x-0 z-40 bg-white/80 shadow-soft">
      <div className="container-custom">
        <div className="flex space-x-1 h-12 items-center">
          {tabs.map(({ key, label, Icon, onClick, href }) => (
            <NavTab
              key={key}
              label={label}
              Icon={Icon}
              active={selected === key}
              activeClass={colorClasses[key].active}
              hoverClass={colorClasses[key].hover}
              onClick={onClick}
              href={href}
            />
          ))}
        </div>
      </div>
    </nav>
    {/* Spacer to offset the fixed tabs bar height */}
    <div className="h-12" aria-hidden="true" />
    </>
  );
};

export default DashboardTabs;
