"use client"
import { useCallback, useEffect, useRef, useState } from 'react';
import CodePanel from './CodePanel'
import { FileData, Message, StatusStep, WorkspaceData } from '@/types/workspace';
import ChatPanel from './ChatPanel';
import { MIN_CREDITS_TO_GENERATE } from '@/lib/constants';
import { toast } from "sonner"
interface WorkspaceClientProps {
    initialPrompt: string | null;
    workspace: WorkspaceData | null;
    userCredits: number;
    userId: string;
    userPlan: string;
}

function parseMessages(raw: unknown): Message[] {
    if (!raw) return [];

    if (typeof raw === "string") {
        try {
            raw = JSON.parse(raw);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(raw)) return [];
    return raw.filter(
        (m): m is Message =>
            typeof m === "object" && m !== null && "role" in m && "content" in m
    );
}

function parseFileData(raw: unknown): FileData | null {
    if (!raw || typeof raw !== "object") return null;
    const f = raw as Record<string, unknown>;
    if (!f.files || !f.dependencies) return null;
    return raw as FileData;
}
const WorkspaceClient = ({
    initialPrompt,
    userCredits,
    userId,
    userPlan,
    workspace
}: WorkspaceClientProps) => {


    const [workspaceId, setWorkspaceId] = useState<string | null>(workspace?.id ?? null)
    const [messages, setMessages] = useState<Message[]>(parseMessages(workspace?.messages))
    const [credits, setCredits] = useState(userCredits)

    const [fileData, setFileData] = useState<FileData | null>(parseFileData(workspace?.fileData))
    const [isGenerating, setIsGenerating] = useState(false);
    const [statusLog, setStatusLog] = useState<StatusStep[]>([]);
    const [isImproving, setIsImproving] = useState(false)
    // AbortController refs — used to cancel in-flight streams
    const generateAbortRef = useRef<AbortController | null>(null);
    const improveAbortRef = useRef<AbortController | null>(null);

    // Refs to avoid stale closures in callbacks
    const messagesRef = useRef<Message[]>(messages);
    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    const workspaceIdRef = useRef<string | null>(workspaceId);
    useEffect(() => {
        workspaceIdRef.current = workspaceId;
    }, [workspaceId]);

    // fileData ref — so handleImprove never closes over stale fileData
    // even as file_patch events stream in
    const fileDataRef = useRef<FileData | null>(fileData);
    useEffect(() => {
        fileDataRef.current = fileData;
    }, [fileData]);


    const handleFilePatch = useCallback((patches: FileData) => {
        setFileData(patches)
    }, [])

    const pushStep = (label: string) => {
        setStatusLog((prev) => [
            ...prev.map((s, i) =>
                i === prev.length - 1 ? { ...s, status: "done" as const } : s
            ),
            { label, status: "running" as const },
        ]);
    };

    const completeSteps = () => {
        setStatusLog((prev) =>
            prev.map((s, i) =>
                i === prev.length - 1 ? { ...s, status: "done" as const } : s
            )
        );
    };

    const handleGenerate = useCallback(
        async (prompt: string, imageUrl?: string) => {
            if (isGenerating) return
            if (credits < MIN_CREDITS_TO_GENERATE) return


            const userMessage: Message = {
                role: "user", content: prompt,
                ...(imageUrl ? { imageUrl } : {})
            }

            const currentMessages = messagesRef.current;
            const currentWorkspaceId = workspaceIdRef.current;

            setMessages((prev) => [...prev, userMessage]);
            setIsGenerating(true);
            setStatusLog([{ label: "Thinking…", status: "running" }]);
            // create a fresh AbortController for this req
            const abortController = new AbortController()
            generateAbortRef.current = abortController
            try {
                const res = await fetch("/api/gen-ai-code", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    signal: abortController.signal,
                    body: JSON.stringify({
                        workspaceId: currentWorkspaceId,
                        userId,
                        messages: [...currentMessages, userMessage],
                        fileData: fileDataRef.current,
                    }),
                });

                if (res.status === 403) {
                    toast.error(
                        "Upgrade to Starter or Pro to use Improve with Forge Agent."
                    );
                    setMessages((prev) => prev.slice(0, -2));
                    return;
                }
                if (res.status === 402) {
                    toast.error("Not enough credits.");
                    setMessages((prev) => prev.slice(0, -2));
                    return;
                }
                if (!res.ok) {
                    const error = await res.text();
                    console.log("GEN AI API ERROR:", res.status, error);
                    throw new Error(error || "Generate failed");
                }

                if (!res.body) {
                    throw new Error("No stream body received");
                }
                const reader = res.body.getReader()
                const decoder = new TextDecoder()
                let buffer = ""
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split("\n\n");
                    buffer = lines.pop() ?? "";

                    for (const line of lines) {
                        if (!line.startsWith("data: ")) continue;
                        try {
                            const event = JSON.parse(line.slice(6));
                            if (event.type === "status") {
                                pushStep(event.message);
                            } else if (event.type === "done") {
                                completeSteps();
                                setWorkspaceId(event.workspaceId);
                                setFileData(event.fileData);
                                setCredits(event.creditsRemaining);
                                setMessages((prev) => [
                                    ...prev,
                                    { role: "assistant", content: event.assistantMessage },
                                ]);
                                window.history.replaceState(
                                    null,
                                    "",
                                    `/workspace?id=${event.workspaceId}`
                                );
                            } else if (event.type === "error") {
                                throw new Error(event.message);
                            }
                        } catch {
                            // skip malformed SSE lines
                        }
                    }
                }
            } catch (err) {
                // User-initiated stop — silently roll back the user message
                if (err instanceof Error && err.name === "AbortError") {
                    setMessages((prev) => prev.slice(0, -1));
                    return;
                }
                console.error(err);
                toast.error(
                    err instanceof Error ? err.message : "Something went wrong."
                );
                setMessages((prev) => prev.slice(0, -1));
            } finally {
                generateAbortRef.current = null;
                setIsGenerating(false);
                setStatusLog([]);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [credits, isGenerating, userId]
        // fileData intentionally omitted — read via fileDataRef

    )

    const handleStop = useCallback(() => {
        generateAbortRef.current?.abort()
        improveAbortRef.current?.abort()
    }, [])
    return (
        <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-[#0a0a0a]">
            <ChatPanel messages={messages}
                isGenerating={isGenerating}
                isImproving={false}
                statusLog={statusLog}
                credits={credits}
                initialPrompt={initialPrompt}
                onStop={handleStop}
                onGenerate={handleGenerate}
                userId={userId}
                workspaceId={workspaceId}
                appTitle={fileData?.title ?? workspace?.title ?? null} />

            {/* code panel-right */}
            <CodePanel fileData={fileData}
                isGenerating={isGenerating}
                statusLog={statusLog}
                onFilePatch={handleFilePatch}
                onImprove={async () => { }}
                onFixError={async (error) => {
                    await handleGenerate(
                        `There is an error in the preview:\n\n\`\`\`\n${error}\n\`\`\`\n\nPlease fix it`
                    )
                }} appTitle={null}
                isImproving={isImproving}
                isProUser={false} />

        </div>
    )
}

export default WorkspaceClient
