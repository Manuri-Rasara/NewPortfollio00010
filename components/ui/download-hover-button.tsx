"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { ArrowBigDown, ArrowBigLeft, ArrowDown } from "lucide-react"

export default function AnimatedDownloadButton() {
  const [isHovered, setIsHovered] = React.useState(false)

  return (
    <a
      href="/Assets/CV/Manuri_Hewage_Resume.pdf"
      download
      className="absolute center "
    >
      <motion.div
        initial={{ width: 200, height: 64 }}
        whileHover={{ width: 220 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        transition={{ duration: 0.3 }}
        className="bg-[#1A3DE8] flex items-center justify-center overflow-hidden relative"
        style={{ borderRadius: 32 }}
      >
        <motion.div
          className="absolute"
          animate={{
            opacity: isHovered ? 0 : 1,
            scale: isHovered ? 0.5 : 1
          }}
          transition={{ duration: 0.2 }}
        >
          <span className="text-white text-l font-bold">Download CV</span>
        </motion.div>

        <motion.div
          className="w-full flex justify-center items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: isHovered ? 1 : 0 }}
          transition={{ duration: 0.2, delay: isHovered ? 0.1 : 0 }}
        >
          <span className="text-white text-lg font-bold whitespace-nowrap">
            <ArrowDown />
          </span>
        </motion.div>
      </motion.div>
    </a>
  )
}
