import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from "@/components/ui/dialog";
import Image from "next/image";
import Link from "next/link";

interface LicenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: () => void;
}

export function LicenseDialog({ open, onOpenChange, onAgree }: LicenseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <div className="flex flex-col items-center mb-4 pt-4 bg-[#f5f5f5]">
          <div className="flex items-center gap-2 mb-1">
            <Image src="/cc-icon.svg" alt="CC Icon" width={20} height={20} />
            <Image src="/by-icon.svg" alt="BY Icon" width={20} height={20} />
            <Image src="/nc-icon.svg" alt="NC Icon" width={20} height={20} />
            <Image src="/sa-icon.svg" alt="SA Icon" width={20} height={20} />
            <span className="font-bold">CC BY-NC-SA 4.0</span>
          </div>
          <h2 className="text-2xl font-bold uppercase mb-2">ATTRIBUTION-NONCOMMERCIAL-SHAREALIKE 4.0 INTERNATIONAL</h2>
          <p className="text-base">Deed</p>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          <div className="bg-gray-100 p-4 mb-6 rounded flex justify-between items-center">
            <div className="text-sm">
              <span className="font-medium">Canonical URL: </span>
              <Link
                href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en"
                target="_blank"
                className="text-blue-600 hover:underline"
              >
                https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en
              </Link>
            </div>
            <Link
              href="https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en"
              target="_blank"
              className="text-orange-700 hover:underline"
            >
              See the legal code
            </Link>
          </div>

          <div className="space-y-6 px-2">
            <div>
              <h3 className="font-bold mb-3">You are free to:</h3>
              <div className="ml-6 space-y-4">
                <div>
                  <p className="font-medium">Share</p>
                  <p className="text-sm">— copy and redistribute the material in any medium or format</p>
                </div>
                <div>
                  <p className="font-medium">Adapt</p>
                  <p className="text-sm">— remix, transform, and build upon the material</p>
                </div>
              </div>
              <p className="text-sm mt-3 ml-6">The licensor cannot revoke these freedoms as long as you follow the license terms</p>
            </div>

            <div>
              <h3 className="font-bold mb-3">Under the following terms:</h3>
              <div className="ml-6 space-y-4">
                <div className="flex gap-2">
                  <div className="flex-shrink-0 mt-1">
                    <Image src="/by-icon.svg" alt="Attribution Icon" width={20} height={20} />
                  </div>
                  <div>
                    <p className="font-medium">Attribution</p>
                    <p className="text-sm">— You must give <Link href={"https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-appropriate-credit"} className="text-blue-600 hover:underline" target="_blank">appropriate credit</Link>, provide a link to the license, and <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-indicate-changes" target="_blank" className="text-blue-600 hover:underline">indicate if changes were made</Link>. You may do so in any reasonable manner, but not in any way that suggests the licensor endorses you or your use.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex-shrink-0 mt-1">
                    <Image src="/nc-icon.svg" alt="NonCommercial Icon" width={20} height={20} />
                  </div>
                  <div>
                    <p className="font-medium">NonCommercial</p>
                    <p className="text-sm">— You may not use the material for <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-commercial-purposes" className="text-blue-600 hover:underline" target="_blank">commercial purposes</Link>.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex-shrink-0 mt-1">
                    <Image src="/sa-icon.svg" alt="ShareAlike Icon" width={20} height={20} />
                  </div>
                  <div>
                    <p className="font-medium">ShareAlike</p>
                    <p className="text-sm">— If you remix, transform, or build upon the material, you must distribute your contributions under the <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-same-license" className="text-blue-600 hover:underline" target="_blank">same license</Link> as the original.</p>
                  </div>
                </div>
                <div>
                  <p className="font-medium">No additional restrictions</p>
                  <p className="text-sm">— You may not apply legal terms or <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-technological-measures" className="text-blue-600 hover:underline" target="_blank">technological measures</Link> that legally restrict others from doing anything the license permits.</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-bold mb-3">Notices:</h3>
              <div className="space-y-3 text-sm ml-6">
                <p>
                  You do not have to comply with the license for elements of the material in the public domain or where your use is permitted by an applicable <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en#ref-exception-or-limitation" target="_blank" className="text-blue-600 hover:underline">exception or limitation</Link>.
                </p>
                <p>
                  No warranties are given. The license may not give you all of the permissions necessary for your intended use. For example, other rights such as <Link href="" className="text-blue-600 hover:underline" target="_blank">publicity</Link>, <Link href="" className="text-blue-600 hover:underline" target="_blank">privacy</Link>, or <Link href="" className="text-blue-600 hover:underline" target="_blank">moral rights</Link> may limit how you use the material.
                </p>
              </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-md">
              <h3 className="font-bold mb-2 text-center">Notice</h3>
              <p className="text-sm mb-3">
                This deed highlights only some of the key features and terms of the actual license. It is not a license and has no legal value. You should carefully review all of the terms and conditions of the actual license before using the licensed material.
              </p>
              <p className="text-sm">
                Creative Commons is not a law firm and does not provide legal services. Distributing, displaying, or linking to this deed or the license that it summarizes does not create a lawyer-client or any other relationship.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="min-w-24">
            Cancel
          </Button>
          <Button onClick={onAgree} className="min-w-24 bg-black text-white hover:bg-gray-800">
            Agree
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog >
  );
}
