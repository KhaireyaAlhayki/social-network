import React from 'react';
import { Users } from 'lucide-react';
import { User } from '@/lib/fetchEligibleUsers';
import { useWebSocket } from '@/lib/useWebSocket'; // Update import path

interface ConversationListProps {
  users: User[];
  startConversation: (user: User) => void;
}

const ConversationList: React.FC<ConversationListProps> = ({ 
  users, 
  startConversation 
}) => {
  const { userStatus } = useWebSocket(); 
  
  return (
    <div className="w-full h-full flex flex-col">
      <div className="p-3 border-b">
        <h4 className="font-medium flex items-center">
          <Users className="h-4 w-4 mr-2" />
          Direct Messages
        </h4>
      </div>
      <div className="flex-1 overflow-y-auto">
        {users.length === 0 ? (
          <div className="text-center text-gray-500 p-4">
            No eligible contacts found
          </div>
        ) : (
          <ul>
            {users.map((user) => (
              <li 
                key={user.id}
                className="p-3 hover:bg-gray-50 cursor-pointer flex items-center"
                onClick={() => startConversation(user)}
              >
                {/* Status dot removed */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{user.name}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ConversationList;