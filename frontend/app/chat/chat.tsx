import { useState } from "react";
import { useChatWebSocket } from "@/lib/useChatWebSocket";

// At the top, define a type for your message
type Message = {
  content: string;
  // add other fields as needed
};

interface ChatProps {
  userId: string;
}

export default function Chat({ }: ChatProps) {
  const { messages, sendMessage } = useChatWebSocket();
  const [input, setInput] = useState("");

  const handleSend = () => {
    sendMessage({
      type: "private_message",
      content: input,
      recipient_id: "otherUserId", // set appropriately
      chat_type: "dm",
      timestamp: Date.now(),
    });
    setInput("");
  };

  return (
    <div>
      <div>
        {messages.map((msg: Message, i: number) => (
          <div key={i}>{msg.content}</div>
        ))}
      </div>
      <input value={input} onChange={e => setInput(e.target.value)} />
      <button onClick={handleSend}>Send</button>
    </div>
  );
}