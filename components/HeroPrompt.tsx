'use client'
import React, { Suspense, useEffect, useRef, useState } from 'react'
import { Button } from './ui/button'
import { HoleBackground } from './animate-ui/components/backgrounds/hole'
import { Badge } from './ui/badge'
import { BlueTitle, GrayTitle } from './reusable'
import { cn } from '@/lib/utils'
import { PLACEHOLDERS, SUGGESTIONS } from '@/lib/data'
import { useRouter } from 'next/navigation'
import { SignInButton, useAuth } from '@clerk/nextjs'
import { ArrowRight } from 'lucide-react'

const HeroPrompt = () => {
    const { isSignedIn } = useAuth()

    const router = useRouter()
    const textAreaRef = useRef<HTMLTextAreaElement>(null)

    const [isFocused, setIsFocused] = useState(false)
    const [placeHolderIndex, setPlaceHolderIndex] = useState(0)
    const [prompt, setPrompt] = useState("")

    const handleSuggestion = (s: string) => {
        setPrompt(s)
        textAreaRef.current?.focus()
    }
    const handleSubmit = () => {
        if (!prompt.trim() || !isSignedIn) return;
        router.push(`/workspace?prompt=${encodeURIComponent(prompt.trim())}`)
    }
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            handleSubmit()
        }
    }
    useEffect(() => {
        if (isFocused || prompt) return
        const t = setInterval(() => {
            setPlaceHolderIndex((i) => (i + 1) % PLACEHOLDERS.length)
        }, 3000);
        return () => clearInterval(t)

    }, [isFocused, prompt])

    useEffect(() => {
        const el = textAreaRef.current
        if (!el) return;
        el.style.height = "auto";
        el.style.height = Math.min(el.scrollHeight, 200) + "px";

    }, [prompt])
    return (
        <section className="relative flex flex-col items-center overflow-hidden px-4 pb-24 pt-40 text-center">
            <Suspense fallback={null}>

                <HoleBackground className="absolute inset-0 h-full w-full"
                    style={{
                        maskImage:
                            "linear-gradient(to bottom,rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.5) 50%,transparent 100%)",
                        WebkitMaskImage: "linear-gradient(to bottom,rgba(0,0,0,0.6) 0%,rgba(0,0,0,0.5) 50%,transparent 100%)"
                    }} />
            </Suspense>
            <Badge variant="outline" className="gap-2 p-4 backdrop-blur-sm">
                <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                <span>Powered by Gemini 3.5 Flash</span>
            </Badge>
            <h1 className="mx-auto max-w-3xl text-balance font-serif text-5xl leading-tight tracking-tight sm:text-5xl lg:7xl z-10">
                <GrayTitle>Smart Your Dream..</GrayTitle><br /><BlueTitle>From a single prompt...</BlueTitle>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-balance text-base leading-relaxed text-white/40 z-10">
                Describe what you want to build. AI writes the code, picks the
                packages, and renders a live preview all inside your browser.
            </p>

            {/* Prompt Box */}
            <div className="relative mx-auto mt-12 w-full max-w-2xl">
                <div className={cn("rounded-2xl border bg-[#111111] duration-200",
                    isFocused ? "border-white/20 ring-1 ring-white/8" : "border-white/8"
                )}>
                    <textarea
                        ref={textAreaRef}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)} onKeyDown={handleKeyDown}
                        rows={1}
                        className="w-full resize-none bg-transparent px-5 pb-4 pt-5 text-sm placeholder:text-white/20 focus:outline-none sm:text-base"
                        style={{ minHeight: 56, maxHeight: 200 }}
                        placeholder={PLACEHOLDERS[placeHolderIndex]} />

                    <div className="flex items-center justify-between border-t border-white/6 px-4 py-2.5">
                        <span className="text-xs text-white/20">
                            Press ⏎ to generate · Shift+⏎ for new line
                        </span>
                        {
                            isSignedIn ? (
                                <Button onClick={handleSubmit} disabled={!prompt.trim()} className="j+h-8 rounded-full px-5 font-semibold" variant={prompt.trim() ? "default" : "secondary"}>Generate<ArrowRight className="h-3.5 w-3.5" /></Button>
                            ) : (
                                <SignInButton mode="modal">
                                    <Button className="h-8 rounded-full bg-white px-5 font-semibold">Generate<ArrowRight className="h-3.5 w-3.5" /></Button>
                                </SignInButton>
                            )
                        }
                    </div>
                </div>
                {/* suggestion  */}
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {SUGGESTIONS.map((s) => (
                        <button key={s} className="rounded-full border border-white/8 bg-white/4 px-3 py-1.5 text-xs text-white/40 hover:border-white/15 hover:bg-white/8 hover:text-white/70" onClick={() => handleSuggestion(s)}
                        >{s}</button>
                    ))}
                </div>

            </div>

            <p className="mt-10 text-xs text-white/20">
                No credit card required · 10 free generations on sign up
            </p>
        </section>
    )
}

export default HeroPrompt
