import React from 'react';

type Message = {
  type: string;
  sender_id: string;
  content: string;
  timestamp: number;
  recipient_id?: string;
  group_id?: string;
  sender_name?: string;
};

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  typingUsers: { [key: string]: string };
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

// Messages and typing indicators

const MessageList: React.FC<MessageListProps> = ({ messages, currentUserId, typingUsers, messagesEndRef }) => {
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      {messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-gray-500">
          <svg className="h-8 w-8 mb-2" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h12a2 2 0 012 2z" /></svg>
          <p>No messages yet</p>
          <p className="text-sm">Start your conversation!</p>
        </div>
      ) : (
        messages.map((msg, index) => (
          <div
            key={index}
            className={`flex ${msg.sender_id === currentUserId ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs p-3 rounded-lg ${msg.sender_id === currentUserId 
                ? 'bg-blue-500 text-white rounded-br-none' 
                : 'bg-gray-100 text-gray-800 rounded-bl-none'}`}
            >
              <p className="break-words">{msg.content}</p>
              <p className={`text-xs mt-1 ${msg.sender_id === currentUserId ? 'text-blue-100' : 'text-gray-500'}`}>
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))
      )}
      <div ref={messagesEndRef} />
      {/* Typing indicator */}
      {Object.keys(typingUsers).length > 0 && (
        <div className="text-xs text-gray-500 mt-2">
          {Object.values(typingUsers).join(', ')} {Object.values(typingUsers).length === 1 ? 'is' : 'are'} typing...
        </div>
      )}
    </div>
  );
};

export default MessageList; 