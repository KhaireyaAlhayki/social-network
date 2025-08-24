"use client";
import React from "react";
import { Home, Users, User as UserIcon, Sparkles, Heart, Shield } from "lucide-react";

export type TabKey = "home" | "people" | "groups" | "profile";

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
  return (
    <>
    <nav className="backdrop-blur-custom border-b border-neutral-200/50 fixed top-16 inset-x-0 z-40 bg-white/80 shadow-soft">
      <div className="container-custom">
        <div className="flex space-x-1 h-12 items-center">
          <button 
            onClick={onSelectHome} 
            className={`nav-link-creative group transition-all duration-300 ${
              selected === "home" 
                ? "nav-link-active bg-gradient-to-r from-primary-50/90 to-secondary-50/90 text-primary-700 border-primary-300 shadow-soft" 
                : "hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 hover:text-primary-600 hover:border-primary-200"
            }`}
          >
            <Home className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
            <span className="group-hover:scale-105 transition-transform duration-300">Home</span>
          </button>
          
          <button 
            onClick={onSelectPeople} 
            className={`nav-link-creative group transition-all duration-300 ${
              selected === "people" 
                ? "nav-link-active bg-gradient-to-r from-primary-50/90 to-secondary-50/90 text-primary-700 border-primary-300 shadow-soft" 
                : "hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 hover:text-primary-600 hover:border-primary-200"
            }`}
          >
            <Users className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
            <span className="group-hover:scale-105 transition-transform duration-300">People</span>
          </button>
          
          <button 
            onClick={onSelectGroups} 
            className={`nav-link-creative group transition-all duration-300 ${
              selected === "groups" 
                ? "nav-link-active bg-gradient-to-r from-secondary-50/90 to-primary-50/90 text-secondary-700 border-secondary-300 shadow-soft" 
                : "hover:bg-gradient-to-r hover:from-secondary-50/50 hover:to-primary-50/50 hover:text-secondary-600 hover:border-secondary-200"
            }`}
          >
            <Users className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
            <span className="group-hover:scale-105 transition-transform duration-300">Groups</span>
          </button>
          
          <button 
            onClick={onSelectProfile} 
            className={`nav-link-creative group transition-all duration-300 ${
              selected === "profile" 
                ? "nav-link-active bg-gradient-to-r from-success-50/90 to-warning-50/90 text-success-700 border-success-300 shadow-soft" 
                : "hover:bg-gradient-to-r hover:from-success-50/50 hover:to-warning-50/50 hover:text-success-600 hover:border-success-200"
            }`}
          >
            <UserIcon className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
            <span className="group-hover:scale-105 transition-transform duration-300">Profile</span>
          </button>
        </div>
      </div>
    </nav>
    {/* Spacer to offset the fixed tabs bar height */}
    <div className="h-12" aria-hidden="true" />
    </>
  );
};

export default DashboardTabs;
