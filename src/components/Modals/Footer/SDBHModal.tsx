"use client";

import CopyrightModal from "@/components/Modals/Footer/CopyrightModal";

type SDBHModalProps = {
  triggerClassName?: string;
};

const SDBHModal = ({ triggerClassName }: SDBHModalProps) => {
  return (
    <CopyrightModal label="Semantic Dictionary of Biblical Hebrew (SDBH)" title="Semantic Dictionary of Biblical Hebrew" triggerClassName={triggerClassName}>
      <p>
        Semantic domains are from the <a href="https://github.com/ubsicap/ubs-open-license" className="text-primary hover:underline">UBS Dictionary of Biblical Hebrew</a> by Reinier de Blois, © United Bible Societies, 2023, adapted from the <a href="https://semanticdictionary.org" className="text-primary hover:underline">Semantic Dictionary of Biblical Hebrew</a> © 2000–2023 United Bible Societies, available under <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.en" className="text-primary hover:underline">CC BY-SA 4.0</a>.
      </p>
      <p>
        Adapted for this site: each word in the text is matched to its sense in the dictionary, and only nouns, verbs and adjectives are grouped. The adapted data is shared under the same license.
      </p>
    </CopyrightModal>
  );
};

export default SDBHModal;
