"use client";
import React from "react";
import { ProfilePage } from "../../profile/page";
import UserProfilePage from "../UserProfilePage";
import PeoplePage from "../PeoplePage";
import GroupsPanel from "./GroupsPanel";
import HomeFeed from "./HomeFeed";

export type DashboardPageKey = "home" | "profile" | "people" | "groups" | "user_profile";

interface GroupsPanelProps {
  selectedGroupId: string | null;
  onBack: () => void;
  onSelectGroup: (id: string) => void;
  groupUnreadCounts: { [groupId: string]: number };
  onOpenGroupChat: (groupId: string) => void;
}

interface HomeFeedProps {
  user: any;
  posts: any[];
  setPosts: (updater: any) => void;
  feedLoading: boolean;
  postContent: string;
  setPostContent: (v: string) => void;
  postImage: File | null;
  setPostImage: (f: File | null) => void;
  privacy: "public" | "almost_private" | "private";
  setPrivacy: (v: "public" | "almost_private" | "private") => void;
  followers: any[];
  allowedFollowers: string[];
  setAllowedFollowers: (ids: string[]) => void;
  fetchingFollowers: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  submitting: boolean;
  handleSubmit: (e: React.FormEvent) => void;
  getAvatarUrl: (path?: string) => string | undefined;
  onGoToPeople: () => void;
}

interface DashboardMainContentProps {
  selectedPage: DashboardPageKey;
  selectedUserProfileId: string | null;
  onBackFromUserProfile: () => void;
  groups: GroupsPanelProps;
  home: HomeFeedProps;
}

const DashboardMainContent: React.FC<DashboardMainContentProps> = ({
  selectedPage,
  selectedUserProfileId,
  onBackFromUserProfile,
  groups,
  home,
}) => {
  return (
    <div className="px-4 py-6 sm:px-0 animate-fade-in">
      {selectedPage === "user_profile" && selectedUserProfileId ? (
        <div className="animate-slide-in-left">
          <UserProfilePage userId={selectedUserProfileId} onBack={onBackFromUserProfile} />
        </div>
      ) : selectedPage === "profile" ? (
        <div className="animate-slide-in-left">
          <ProfilePage />
        </div>
      ) : selectedPage === "people" ? (
        <div className="animate-slide-in-left">
          <PeoplePage />
        </div>
      ) : selectedPage === "groups" ? (
        <div className="animate-slide-in-left">
          <GroupsPanel
            selectedGroupId={groups.selectedGroupId}
            onBack={groups.onBack}
            onSelectGroup={groups.onSelectGroup}
            groupUnreadCounts={groups.groupUnreadCounts}
            onOpenGroupChat={groups.onOpenGroupChat}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-slide-in-left">
          <HomeFeed {...home} />
        </div>
      )}
    </div>
  );
};

export default DashboardMainContent;
