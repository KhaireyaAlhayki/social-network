import { useState, useEffect, useRef } from "react";
import { useWebSocket } from "@/lib/useWebSocket";
import { User } from "../dashboard/types";
import { Paperclip, X } from "lucide-react";
import { setActiveChat, clearActiveChat } from "../lib/chatActivity";
import { validateMessageLength, countCharacters } from "../../lib/utils/textUtils";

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
  onMessageActivity?: (userId: string, isNewMessage?: boolean) => void;
}

export default function Chat({ currentUser, recipient, onClose, onMessageActivity }: ChatProps) {
  const { send, lastMessage, isConnected } = useWebSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [typingUsers, setTypingUsers] = useState<{ [userId: string]: string }>({});
  const [characterLimitError, setCharacterLimitError] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const hasInitialScrolledRef = useRef(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const emojiList = ['😀','😂','😍','😎','😭','👍','🎉','🔥','❤️','😅','😇','😉','😜','🤔','🙌','🥳','😡','🤩','😏'];

  // Mark this private chat as active to suppress global toasts
  useEffect(() => {
    if (recipient?.id) {
      setActiveChat({ type: 'private', userId: recipient.id });
    }
    return () => {
      clearActiveChat();
    };
  }, [recipient?.id]);

  useEffect(() => {
    if (lastMessage?.type === 'private_message' && 
        (lastMessage.sender_id === recipient.id || lastMessage.sender_id === currentUser.id)) {
      
      const messageId = lastMessage.message_id || lastMessage.id || Date.now().toString();
      
      setMessages(prev => {
        // Check if message already exists
        const exists = prev.some(msg => 
          (msg.id === messageId) || 
          (msg.sender_id === lastMessage.sender_id && 
           msg.content === lastMessage.content && 
           Math.abs(msg.timestamp - lastMessage.timestamp) < 1000) // Within 1 second
        );
        
        if (exists) return prev;
        
        return [...prev, {
          id: messageId,
          sender_id: lastMessage.sender_id,
          content: lastMessage.content,
          timestamp: lastMessage.timestamp
        }];
      });
    }
  }, [lastMessage, recipient.id, currentUser.id]);

  useEffect(() => {
    // Reset scroll flag when recipient changes
    hasInitialScrolledRef.current = false;
    
    if (recipient && currentUser) {
      fetch(`/api/messages/history?user1=${currentUser.id}&user2=${recipient.id}`)
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
          }
          return res.json();
        })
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
          // Scroll to bottom only once when initially opening chat
          if (!hasInitialScrolledRef.current) {
            setTimeout(() => {
              if (messagesContainerRef.current) {
                messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
                hasInitialScrolledRef.current = true;
              }
            }, 100);
          }
        })
        .catch(error => {
          console.error('Error fetching message history:', error);
          setMessages([]);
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
      }, 2000);
    }
  }, [lastMessage, currentUser.id, recipient.name]);

  const handleSend = () => {
    if (!input.trim() || !isConnected) return;
    
    // Validate character limit
    const validation = validateMessageLength(input.trim());
    if (!validation.isValid) {
      setCharacterLimitError(validation.message || "Message too long");
      return;
    }

    const messageId = `temp_${Date.now()}_${Math.random()}`;
    const newMessage = {
      type: "private_message",
      id: messageId,
      message_id: messageId,
      sender_id: currentUser.id,
      recipient_id: recipient.id,
      content: input,
      timestamp: Date.now(),
      chat_type: "dm"
    };

    send(newMessage);

    // Add to local state immediately for better UX
    setMessages(prev => [...prev, {
      id: messageId,
      sender_id: currentUser.id,
      content: input,
      timestamp: Date.now()
    }]);
    
    // Notify parent component about the new message being sent
    if (onMessageActivity) {
      onMessageActivity(recipient.id, true);
    }
    
    setInput("");
  };

  // Call onMessageActivity when a new message is received or sent
  const lastProcessedMessageRef = useRef<string | null>(null);
  
  useEffect(() => {
    if (messages.length > 0 && onMessageActivity) {
      const lastMsg = messages[messages.length - 1];
      // Only trigger for received messages (not our own)
      if (lastMsg.sender_id === recipient.id && lastMsg.id !== lastProcessedMessageRef.current) {
        onMessageActivity(recipient.id, false);
        lastProcessedMessageRef.current = lastMsg.id;
      }
    }
  }, [messages, recipient.id, onMessageActivity]);

  const autoSize = () => {
    if (!inputRef.current) return;
    const el = inputRef.current;
    el.style.height = 'auto';
    const maxHeight = 64; // ~2 lines (base line-height ~24px) + padding
    const newHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${newHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  };

  useEffect(() => {
    autoSize();
  }, [input]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    setInput(newValue);
    // Resize as user types
    autoSize();
    
    // Real-time character limit validation
    if (newValue.length > 600) {
      const validation = validateMessageLength(newValue);
      setCharacterLimitError(validation.message || "Message too long");
    } else {
      setCharacterLimitError(null);
    }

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
  }; // Has potential to include more functionality--copying or replying

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file type (images and GIFs only)
      if (!file.type.startsWith('image/')) {
        alert('Please select an image or GIF file');
        return;
      }
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSendWithFile = async () => {
    if (!selectedFile || uploading || !isConnected) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (response.ok) {
        const result = await response.json();
        
        // Send message with file URL
        const messageId = `temp_${Date.now()}_${Math.random()}`;
        const newMessage = {
          type: "private_message",
          id: messageId,
          message_id: messageId,
          sender_id: currentUser.id,
          recipient_id: recipient.id,
          content: result.file_path,
          timestamp: Date.now(),
          chat_type: "dm",
          is_file: true
        };

        send(newMessage);

        // Add to local state immediately
        setMessages(prev => [...prev, {
          id: messageId,
          sender_id: currentUser.id,
          content: result.file_path,
          timestamp: Date.now()
        }]);

        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        alert('Failed to upload file');
      }
    } catch (error) {
      console.error('File upload error:', error);
      alert('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex flex-col h-full border rounded-lg overflow-hidden">
      {/* Chat header */}
      <div className="bg-gray-100 p-3 border-b flex items-start gap-3">
        <div className="relative mr-0 flex-shrink-0">
          {recipient.avatar ? (
            <img 
              src={recipient.avatar} 
              alt={recipient.name}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
              <span className="text-lg font-medium">
                {recipient.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col">
            <h3 className="font-medium whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-snug">
              {recipient.name}
            </h3>
            {(recipient.followsYou || recipient.youFollow) && (
              <span className="text-xs text-gray-500 mt-0.5">
                {recipient.followsYou && recipient.youFollow ? '(mutual)' : 
                 recipient.followsYou ? '(follower)' : 
                 recipient.youFollow ? '(following)' : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Messages container */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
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
                className={`min-w-0 max-w-[75%] p-3 rounded-lg whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                  msg.sender_id === currentUser.id 
                    ? 'bg-blue-500 text-white' 
                    : 'bg-gray-200'
                }`}
              >
                {msg.content.startsWith('/static/uploads/') ? (
                  <img 
                    src={`http://localhost:8080${msg.content}`} 
                    alt="Shared image" 
                    className="max-w-48 max-h-32 object-cover rounded-lg cursor-pointer"
                    onClick={() => window.open(`http://localhost:8080${msg.content}`, '_blank')}
                  />
                ) : (
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{msg.content}</p>
                )}
                <p className={`text-xs mt-1 ${
                  msg.sender_id === currentUser.id 
                    ? 'text-blue-100' 
                    : 'text-gray-500'
                }`}>
                  {formatTime(msg.timestamp)}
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
              {/* Character limit error */}
        {characterLimitError && (
          <div className="mb-2 text-xs text-red-600">
            {characterLimitError}
          </div>
        )}
        
        {/* File preview */}
        {selectedFile && (
          <div className="mb-2 p-2 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Paperclip className="h-4 w-4 text-blue-600" />
              <span className="text-sm text-blue-800">{selectedFile.name}</span>
              <span className="text-xs text-blue-600">({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)</span>
            </div>
            <button
              onClick={removeSelectedFile}
              className="p-1 text-red-600 hover:text-red-800"
              title="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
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
          
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
            aria-label="Upload file"
            disabled={uploading}
          >
            <Paperclip className="h-5 w-5" />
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
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!selectedFile) handleSend();
              }
            }}
            className="flex-1 border rounded px-3 py-2 mr-2 resize-none overflow-hidden max-h-16"
            placeholder="Type a message..."
            disabled={selectedFile !== null}
            aria-label="Message input"
          />
          <button
            onClick={selectedFile ? handleSendWithFile : handleSend}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            disabled={(!input.trim() && !selectedFile) || !isConnected || uploading}
          >
            {uploading ? 'Uploading...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}