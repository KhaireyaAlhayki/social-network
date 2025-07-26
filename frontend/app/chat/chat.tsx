import { useState, useEffect, useRef } from "react";
import { useWebSocket } from "@/lib/useWebSocket";
import { User } from "@/lib/types";

type Message = {
  id: string;
  sender_id: string;
  content: string;
  timestamp: number;
};

interface ChatProps {
  currentUser: User;
  recipient: User;
  onClose: () => void;
  onMessageActivity?: (userId: string) => void;
}

export default function Chat({ currentUser, recipient, onClose, onMessageActivity }: ChatProps) {
  const { send, lastMessage, userStatus, isConnected } = useWebSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [typingUsers, setTypingUsers] = useState<{ [userId: string]: string }>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const emojiList = ['😀','😂','😍','😎','😭','👍','🎉','🔥','❤️','😅','😇','😉','😜','🤔','🙌','🥳','😡','🤩','😏'];
  
  useEffect(() => {
    if (lastMessage?.type === 'private_message' && 
        (lastMessage.sender_id === recipient.id || lastMessage.sender_id === currentUser.id)) {
      setMessages(prev => [...prev, {
        id: lastMessage.id || Date.now().toString(),
        sender_id: lastMessage.sender_id,
        content: lastMessage.content,
        timestamp: lastMessage.timestamp
      }]);
    }
  }, [lastMessage, recipient.id, currentUser.id]);

  useEffect(() => {
    if (recipient && currentUser) {
      fetch(`/api/messages/history?user1=${currentUser.id}&user2=${recipient.id}`)
        .then(res => res.json())
        .then(data => {
          // Map backend fields to frontend fields
          const mapped = Array.isArray(data) ? data.map((msg: any) => ({
            id: msg.id,
            sender_id: msg.sender_id,
            content: msg.content,
            timestamp: msg.created_at ? new Date(msg.created_at).getTime() : Date.now(),
            recipient_id: msg.recipient_id,
          })) : [];
          setMessages(mapped);
        });
    }
  }, [recipient, currentUser]);

  useEffect(() => {
    if (lastMessage?.type === "typing" && lastMessage.sender_id !== currentUser.id) {
      setTypingUsers(prev => ({
        ...prev,
        [lastMessage.sender_id]: recipient.name 
      }));

      // Remove typing indicator after a short delay
      setTimeout(() => {
        setTypingUsers(prev => {
          const updated = { ...prev };
          delete updated[lastMessage.sender_id];
          return updated;
        });
      }, 2000); // 2 seconds
    }
  }, [lastMessage, currentUser.id, recipient.name]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Call onMessageActivity when a new message is sent
  const handleSend = () => {
    if (!input.trim() || !isConnected) return;

    const newMessage = {
      type: "private_message",
      id: Date.now().toString(),
      sender_id: currentUser.id,
      recipient_id: recipient.id,
      content: input,
      timestamp: Date.now(),
      chat_type: "dm"
    };

    send(newMessage);

    // Immediately add the message to the local state for instant feedback
    setMessages(prev => [
      ...prev,
      {
        ...newMessage,
      }
    ]);

    setInput("");
    if (onMessageActivity) onMessageActivity(recipient.id);
  };

  // Call onMessageActivity when a new message is received
  useEffect(() => {
    if (messages.length > 0 && onMessageActivity) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.sender_id === recipient.id) {
        onMessageActivity(recipient.id);
      }
    }
    
  }, [messages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);

    // Send typing event
    send({
      type: "typing",
      sender_id: currentUser.id,
      recipient_id: recipient.id,
      chat_type: "dm"
    });
  };

  const handleMessageClick = (msg: Message) => {
    console.log('Clicked message:', msg);
  };

  return (
    <div className="flex flex-col h-full border rounded-lg overflow-hidden">
      {/* Chat header */}
      <div className="bg-gray-100 p-3 border-b flex items-center">
        <div className="relative mr-3">
          {(
            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
              <span className="text-lg font-medium">
                {recipient.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>
        <div>
          <h3 className="font-medium">{recipient.name}</h3>
          {/* Remove any status text or dot here */}
        </div>
      </div>

      {/* Messages container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            Start a new conversation with {recipient.name}
          </div>
        ) : (
          messages.map((msg) => (
            <div 
              key={msg.id}
              className={`flex ${msg.sender_id === currentUser.id ? 'justify-end' : 'justify-start'}`}
              onClick={() => handleMessageClick(msg)}
            >
              <div 
                className={`max-w-xs p-3 rounded-lg ${
                  msg.sender_id === currentUser.id 
                    ? 'bg-blue-500 text-white' 
                    : 'bg-gray-200'
                }`}
              >
                <p>{msg.content}</p>
                <p className={`text-xs mt-1 ${
                  msg.sender_id === currentUser.id 
                    ? 'text-blue-100' 
                    : 'text-gray-500'
                }`}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Input area */}
      <div className="border-t p-3 bg-gray-50">
        {Object.keys(typingUsers).length > 0 && (
          <div className="text-xs text-gray-500 mb-2">
            {Object.values(typingUsers).join(', ')} {Object.values(typingUsers).length === 1 ? 'is' : 'are'} typing...
          </div>
        )}
        {!isConnected && (
          <div className="text-sm text-yellow-600 mb-2 flex items-center">
            <span className="flex w-2 h-2 mr-2 rounded-full bg-yellow-500 animate-pulse"></span>
            Connecting...
          </div>
        )}
        <div className="flex items-center space-x-2 mt-2">
          <button
            type="button"
            className="px-2 py-1 text-xl"
            onClick={() => setShowEmojis(e => !e)}
            aria-label="Show emojis"
          >
            😊
          </button>
          {showEmojis && (
            <div className="absolute bottom-12 right-0 bg-white border rounded shadow p-2 flex flex-wrap w-64 z-50">
              {emojiList.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  className="text-2xl p-1 hover:bg-gray-100 rounded"
                  onClick={() => {
                    setInput(input + emoji);
                    setShowEmojis(false);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <input
            value={input}
            onChange={handleInputChange}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            className="flex-1 border rounded px-3 py-2 mr-2"
            placeholder="Type a message..."
          />
          <button
            onClick={handleSend}
            className="px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 disabled:opacity-50"
            disabled={!input.trim() || !isConnected}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}