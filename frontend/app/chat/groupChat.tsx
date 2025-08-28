import { useState, useEffect, useRef } from "react";
import { useWebSocket } from "@/lib/useWebSocket";
import { User } from "../dashboard/types";
import { Users, Paperclip, X } from "lucide-react";
import { setActiveChat, clearActiveChat } from "../lib/chatActivity";
import { getAvatarUrl } from "@/lib/utils/avatar";
import { validateMessageLength, countCharacters } from "../../lib/utils/textUtils";

type GroupMessage = {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar?: string;
  content: string;
  timestamp: number;
};

interface GroupChatProps {
  currentUser: User;
  groupId: string;
  groupName: string;
  onClose: () => void;
  onMessageActivity?: (groupId: string) => void;
  groupAvatarPath?: string;
}

export default function GroupChat({ currentUser, groupId, groupName, onClose, onMessageActivity, groupAvatarPath }: GroupChatProps) {
  const { send, lastMessage, isConnected } = useWebSocket();
  const [messages, setMessages] = useState<GroupMessage[]>([]);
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
  
  // Mark this group chat as active to suppress global toasts
  useEffect(() => {
    if (groupId) {
      setActiveChat({ type: 'group', groupId });
    }
    return () => {
      clearActiveChat();
    };
  }, [groupId]);
  
  // Handle incoming WebSocket messages
  useEffect(() => {
    if (lastMessage?.type === 'group_message' && lastMessage.group_id === groupId) {
      const messageId = lastMessage.message_id || lastMessage.id || Date.now().toString();
      
      setMessages(prev => {
        // Check if message already exists
        const exists = prev.some(msg => 
          (msg.id === messageId) || 
          (msg.sender_id === lastMessage.sender_id && 
           msg.content === lastMessage.content && 
           Math.abs(msg.timestamp - lastMessage.timestamp) < 1000)
        );
        
        if (exists) return prev;
        
        return [...prev, {
          id: messageId,
          sender_id: lastMessage.sender_id,
          sender_name: lastMessage.sender_name || 'Unknown',
          sender_avatar: lastMessage.sender_avatar,
          content: lastMessage.content,
          timestamp: lastMessage.timestamp
        }];
      });
    }
  }, [lastMessage, groupId]);

  // Load message history when component mounts
  useEffect(() => {
    hasInitialScrolledRef.current = false;
    
    if (groupId && currentUser) {
      fetch(`/api/groups/${groupId}/messages`, {
        credentials: 'include'
      })
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          const mapped = Array.isArray(data) ? data.map((msg: any) => ({
            id: msg.id,
            sender_id: msg.sender_id,
            sender_name: msg.sender_name || 'Unknown',
            sender_avatar: msg.sender_avatar,
            content: msg.content,
            timestamp: msg.created_at ? new Date(msg.created_at).getTime() : Date.now(),
          })) : [];
          setMessages(mapped);
          
          // Scroll to bottom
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
          console.error('Failed to fetch group message history:', error);
          setMessages([]);
        });
    }
  }, [groupId, currentUser]);

  // Handle typing indicators
  useEffect(() => {
    if (lastMessage?.type === "group_typing" && 
        lastMessage.group_id === groupId && 
        lastMessage.sender_id !== currentUser.id) {
      setTypingUsers(prev => ({
        ...prev,
        [lastMessage.sender_id]: lastMessage.sender_name || 'Someone'
      }));

      setTimeout(() => {
        setTypingUsers(prev => {
          const updated = { ...prev };
          delete updated[lastMessage.sender_id];
          return updated;
        });
      }, 2000);
    }
  }, [lastMessage, groupId, currentUser.id]);

  const handleSend = () => {
    if (!input.trim() || !isConnected) return;
    
    // Validate character limit
    const validation = validateMessageLength(input.trim());
    if (!validation.isValid) {
      setCharacterLimitError(validation.message || "Message too long");
      return;
    }

    const messageData = {
      type: 'group_message',
      group_id: groupId,
      content: input.trim(),
      sender_id: currentUser.id,
      timestamp: Date.now()
    };

    send(messageData);
    
    // Call onMessageActivity when a new message is sent
    if (onMessageActivity) {
      onMessageActivity(groupId);
    }
    
    setInput("");
  };

  const autoSize = () => {
    if (!inputRef.current) return;
    const el = inputRef.current;
    el.style.height = 'auto';
    const maxHeight = 64; // ~2 lines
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
    autoSize();
    
    // Real-time character limit validation
    if (newValue.length > 600) {
      const validation = validateMessageLength(newValue);
      setCharacterLimitError(validation.message || "Message too long");
    } else {
      setCharacterLimitError(null);
    }
    
    // Send typing indicator
    if (isConnected) {
      send({
        type: 'group_typing',
        group_id: groupId,
        sender_id: currentUser.id,
        sender_name: currentUser.name
      });
    }
  };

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
        const messageData = {
          type: 'group_message',
          group_id: groupId,
          content: result.file_path,
          sender_id: currentUser.id,
          timestamp: Date.now(),
          is_file: true
        };

        send(messageData);
        
        // Call onMessageActivity when a new message is sent
        if (onMessageActivity) {
          onMessageActivity(groupId);
        }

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

  return (
    <div className="flex flex-col h-full border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="bg-gray-100 p-3 border-b flex items-start gap-2">
        <div className="flex items-start gap-2 w-full">
          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center overflow-hidden flex-shrink-0">
            {groupAvatarPath ? (
              <img
                src={getAvatarUrl(groupAvatarPath)}
                alt={groupName}
                className="w-full h-full object-cover"
              />
            ) : (
              <Users className="h-4 w-4 text-white" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-medium whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-snug">{groupName}</h3>
            <span className="text-xs text-gray-500">Group Chat</span>
          </div>
        </div>
      </div>

      {/* Messages container */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No messages yet</p>
            <p className="text-sm">Start the conversation in {groupName}!</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div 
              key={msg.id}
              className={`flex ${msg.sender_id === currentUser.id ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex items-start gap-2 max-w-[75%] ${msg.sender_id === currentUser.id ? 'flex-row-reverse' : ''}`}>
                {msg.sender_id !== currentUser.id && (
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {msg.sender_avatar ? (
                      <img
                        src={getAvatarUrl(msg.sender_avatar)}
                        alt={msg.sender_name}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <span className="text-gray-400 font-bold text-sm">
                        {msg.sender_name[0]?.toUpperCase() || '?'}
                      </span>
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {msg.sender_id !== currentUser.id && (
                    <p className="text-xs text-gray-500 mb-1">{msg.sender_name}</p>
                  )}
                  <div 
                    className={`p-3 rounded-lg whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full ${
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
                      {new Date(msg.timestamp).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </p>
                  </div>
                </div>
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
            aria-label="Upload file"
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
