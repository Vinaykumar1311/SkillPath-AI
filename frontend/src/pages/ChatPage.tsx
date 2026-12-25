import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import {
  BookmarkPlus,
  Bot,
  Copy,
  ExternalLink,
  History,
  Loader2,
  MessageSquarePlus,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, jsonRequest, streamChat } from "../api";
import type { Conversation, Job, Message, SavedJob } from "../types";

const SUGGESTIONS = [
  "Is Python still in demand?",
  "What skills are needed for data science?",
  "How can I become a full-stack developer?",
  "Which programming language should I learn?",
  "What jobs can I get with Java and SQL?",
];

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savedLinks, setSavedLinks] = useState<Set<string>>(new Set());
  const [historyOpen, setHistoryOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    try {
      setConversations(await api<Conversation[]>("/conversations"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversations.");
    }
  };

  useEffect(() => {
    void loadConversations();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const openConversation = async (id: number) => {
    setError("");
    setNotice("");
    setHistoryOpen(false);
    try {
      const data = await api<{ conversation: Conversation; messages: Message[] }>(`/conversations/${id}`);
      setActiveId(id);
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the conversation.");
    }
  };

  const newChat = () => {
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setNotice("");
    setHistoryOpen(false);
  };

  const deleteConversation = async (id: number) => {
    try {
      await api(`/conversations/${id}`, { method: "DELETE" });
      if (activeId === id) newChat();
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the conversation.");
    }
  };

  const submit = async (text: string) => {
    const clean = text.trim();
    if (!clean || streaming) return;
    setError("");
    setNotice("");
    setStreaming(true);
    setDraft("");
    const assistantId = -Date.now();
    const now = new Date().toISOString();
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: "user", content: clean, citations: [], jobs: [], created_at: now },
      { id: assistantId, role: "assistant", content: "", citations: [], jobs: [], created_at: now },
    ]);

    try {
      await streamChat(
        { conversation_id: activeId, message: clean },
        {
          onMeta: (meta) => setActiveId(meta.conversation_id),
          onToken: (token) =>
            setMessages((prev) =>
              prev.map((item) => (item.id === assistantId ? { ...item, content: item.content + token } : item)),
            ),
          onDone: (done) =>
            setMessages((prev) =>
              prev.map((item) =>
                item.id === assistantId
                  ? { ...item, content: done.answer, citations: done.citations || [], jobs: (done.jobs as Job[]) || [] }
                  : item,
              ),
            ),
          onError: (message) => {
            setError(message);
            setMessages((prev) => prev.filter((item) => !(item.id === assistantId && !item.content)));
          },
        },
      );
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request failed.");
      setMessages((prev) => prev.filter((item) => !(item.id === assistantId && !item.content)));
    } finally {
      setStreaming(false);
    }
  };

  const copyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setNotice("Answer copied.");
    } catch {
      setError("Could not copy the answer.");
    }
  };

  const saveJob = async (job: Job) => {
    try {
      await api<SavedJob>("/saved-jobs", jsonRequest("POST", { ...job }));
      setSavedLinks((prev) => new Set(prev).add(job.apply_link));
      setNotice("Job saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the job.");
    }
  };

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === activeId) ?? null,
    [conversations, activeId],
  );

  const historyList = (
    <div className="flex-1 overflow-auto scroll-thin flex flex-col gap-1">
      {conversations.length === 0 && <p className="text-xs p-2" style={{ color: "var(--muted)" }}>No conversations yet.</p>}
      {conversations.map((item) => (
        <div
          key={item.id}
          className="group flex items-center gap-1 rounded-xl px-2 py-2 cursor-pointer"
          style={{ background: activeId === item.id ? "color-mix(in srgb, var(--accent) 14%, transparent)" : "transparent" }}
          onClick={() => void openConversation(item.id)}
        >
          <MessageSquarePlus size={15} style={{ color: "var(--accent)" }} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{item.title}</div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>{item.message_count} {item.message_count === 1 ? "message" : "messages"}</div>
          </div>
          <button className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg" onClick={(event) => { event.stopPropagation(); void deleteConversation(item.id); }} aria-label="Delete conversation"><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="h-full min-h-[calc(100vh-4rem)] flex">
      <aside className="w-64 shrink-0 border-r p-3 hidden xl:flex flex-col gap-2" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <button className="btn btn-primary w-full" onClick={newChat}><Plus size={16} /> New conversation</button>
        <div className="text-xs font-semibold uppercase tracking-wide mt-3 px-1" style={{ color: "var(--muted)" }}>Conversations</div>
        {historyList}
      </aside>

      {historyOpen && (
        <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Conversations">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setHistoryOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] p-4 flex flex-col gap-2 shadow-2xl" style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }}>
            <div className="flex items-center justify-between">
              <div className="font-bold flex items-center gap-2"><History size={17} /> Conversations</div>
              <button className="btn !p-2" onClick={() => setHistoryOpen(false)} aria-label="Close conversations"><X size={16} /></button>
            </div>
            <button className="btn btn-primary w-full" onClick={newChat}><Plus size={16} /> New conversation</button>
            {historyList}
          </aside>
        </div>
      )}

      <section className="flex-1 min-w-0 flex flex-col">
        <div className="xl:hidden flex items-center justify-between gap-2 px-4 py-2 border-b" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          <button className="btn text-sm" onClick={() => setHistoryOpen(true)}><History size={15} /> History ({conversations.length})</button>
          <button className="btn text-sm" onClick={newChat}><Plus size={15} /> New chat</button>
        </div>
        <div className="flex-1 overflow-auto scroll-thin p-4 lg:p-6" style={{ background: "var(--bg)" }}>
          {messages.length === 0 ? (
            <div className="max-w-3xl mx-auto mesh panel p-8 lg:p-12 mt-6">
              <div className="chip mb-4"><Sparkles size={14} /> AI career assistant</div>
              <h1 className="text-3xl lg:text-5xl font-extrabold tracking-tight leading-tight">Your career questions, with memory and real sources.</h1>
              <p className="mt-4 max-w-2xl text-base leading-7" style={{ color: "var(--muted)" }}>
                Ask about skill demand, career transitions or what to learn next. The assistant searches the web, checks live jobs and remembers the conversation.
              </p>
              <div className="grid sm:grid-cols-2 gap-3 mt-7">
                {SUGGESTIONS.map((prompt) => (
                  <button key={prompt} className="panel p-4 text-left text-sm hover:border-emerald-500 transition" onClick={() => void submit(prompt)}>{prompt}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto flex flex-col gap-4">
              {messages.map((message) => (
                <div key={message.id} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={message.role === "user" ? "max-w-[88%] rounded-2xl px-4 py-3 text-white shadow-md" : "panel max-w-[94%] p-4 w-full"}
                    style={message.role === "user" ? { background: "linear-gradient(135deg, var(--accent), var(--accent-2))", color: "#052a20" } : undefined}
                  >
                    {message.role === "assistant" && (
                      <div className="flex items-center gap-2 text-xs font-semibold mb-2" style={{ color: "var(--muted)" }}>
                        <Bot size={15} style={{ color: "var(--accent)" }} /> SkillPath AI
                      </div>
                    )}
                    {message.role === "assistant" ? (
                      message.content ? (
                        <div className="markdown">
                          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{message.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}><Loader2 size={16} className="animate-spin" /> Thinking…</div>
                      )
                    ) : (
                      <div className="whitespace-pre-wrap text-sm leading-6">{message.content}</div>
                    )}
                    {message.role === "assistant" && message.content && (
                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: "var(--border)" }}>
                        <button className="btn !py-1.5 !px-2.5 text-xs" onClick={() => void copyMessage(message.content)}><Copy size={13} /> Copy</button>
                      </div>
                    )}
                    {message.citations.length > 0 && (
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--border)" }}>
                        <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Sources</div>
                        <div className="flex flex-col gap-1 mt-2">
                          {message.citations.map((url) => (
                            <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-xs flex items-center gap-1 break-all" style={{ color: "var(--accent)" }}>
                              <ExternalLink size={12} /> {url}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    {message.jobs.length > 0 && (
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--border)" }}>
                        <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Job cards</div>
                        <div className="grid md:grid-cols-2 gap-3 mt-2">
                          {message.jobs.map((job) => (
                            <div key={job.apply_link || job.title} className="rounded-xl p-3 border" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                              <div className="font-semibold text-sm">{job.title}</div>
                              <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>{job.company} · {job.location}</div>
                              {job.description && <p className="text-xs mt-2 line-clamp-3" style={{ color: "var(--muted)" }}>{job.description}</p>}
                              <div className="flex flex-wrap gap-2 mt-2">
                                {job.apply_link && <a className="btn !py-1 !px-2 text-xs" href={job.apply_link} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> Apply</a>}
                                <button className="btn !py-1 !px-2 text-xs" disabled={savedLinks.has(job.apply_link)} onClick={() => void saveJob(job)}>
                                  <BookmarkPlus size={12} /> {savedLinks.has(job.apply_link) ? "Saved" : "Save"}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="p-4 border-t" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          {(error || notice) && (
            <div className={`max-w-4xl mx-auto mb-3 ${error ? "alert-error" : "alert-success"}`}>
              {error || notice}
            </div>
          )}
          <form className="max-w-4xl mx-auto flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); void submit(draft); }}>
            <textarea
              className="input min-h-[52px] max-h-40 resize-y"
              placeholder="Ask a career question. Use Shift + Enter for a new line."
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submit(draft);
                }
              }}
              rows={2}
            />
            <button type="submit" className="btn btn-primary h-[52px] !px-4" disabled={streaming || !draft.trim()}>
              {streaming ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </form>
          <div className="max-w-4xl mx-auto mt-2 text-xs" style={{ color: "var(--muted)" }}>
            {activeConversation ? `Thread: ${activeConversation.thread_id}` : "A new thread is created on your first message."}
          </div>
        </div>
      </section>
    </div>
  );
}
