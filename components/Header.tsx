import { Show, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs'
import { ArrowRight, Zap } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'
import { Button } from './ui/button'
import PricingModal from './PricingModal'
import { checkUser } from '@/lib/checkUser'
import { PLANS } from '@/lib/constants'
import { Plan } from '@/types/plans'

const Header = async () => {
  const user = await checkUser()
  return (
    <header className="w-full fixed top-0 left-0 z-50 h-16 border-b border-white/6 bg-white/7 backdrop-blur-md">
      <nav className='mx-auto flex h-full max-w-full items-center justify-between px-4 sm:px-6'>
        <Link href="/" className="flex items-center gap-2 select-none">
          <Image src={"/logo.png"} alt="makora logo" width={100} height={100} className='h-9 w-auto rounded-md' />  <span className="
  text-xl 
  font-bold 
  bg-gradient-to-r 
  from-purple-400 
  to-violet-600 
  bg-clip-text 
  text-transparent
">
            Makora
          </span></Link>

        <div className="flex items-center gap-5">
          <Show when="signed-in">
            <Link href="/projects"
              className='text-[13px] font-medium text-white/40 transition-colors hover:text-white/80'>Projects</Link>

            {user && (
              <PricingModal>
                <span className="
      inline-flex
      h-8
      items-center
      gap-1.5
      rounded-full
      border
      border-white/10
      bg-white/5
      px-3
      text-xs
      text-white/70
    ">
                  <Zap className="h-3.5 w-3.5 fill-white/70" />

                  <span>
                    {/* {user.credits}/{PLANS[user.plan as Plan].credits} credits */}
                    {user.credits} credits
                  </span>

                </span>
              </PricingModal>
            )}
            <UserButton />
          </Show>

          <Show when="signed-out">
            <SignInButton mode='modal' >
              <Button variant="ghost" size="sm" className="text-white/40">Sign In</Button>
            </SignInButton>
            <SignUpButton mode="modal">
              <Button size="sm" className="h-8 rounded-full font-semibold active:scale-95 px-4 pt-0.5 bg-white text-black">Get Started
                <ArrowRight className="h-3 w-3 opacity-60" /></Button>
            </SignUpButton>
          </Show>

        </div>
      </nav>
    </header>
  )
}

export default Header
