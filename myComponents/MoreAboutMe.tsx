import MotionButton from "../components/ui/motion-button";
import Link from "next/link";
import { Pagination } from "@/components/ui/pagination";
import StackTower from "@/components/StackTower";

const prev = {
  title: "Home",
  href: "/#work",
};

const next = {
  title: "Next Work",
  href: "/mosqguard",
};

export default function MoreAboutMe() {
  return (
    <div className="flex items-center justify-center mt-4 md:mt-6">

      <div className="absolute top-0 left-0 right-0 z-20 px-4 sm:px-10 py-3">
        <Pagination next={next} previous={prev} />
      </div>



      <Link href="/AboutMe">
        <MotionButton label="More About Me" />
      </Link>
    </div>
  );
}