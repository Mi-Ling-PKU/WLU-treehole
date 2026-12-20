import type { Language } from "@/lib/i18n-core";

type NoticeSection = {
  heading: string;
  paragraphs: string[];
};

export type UserNotice = {
  title: string;
  sections: NoticeSection[];
};

const notices: Record<Language, UserNotice> = {
  zh: {
    title: "用户须知",
    sections: [
      {
        heading: "一、法律声明",
        paragraphs: [
          "用户在使用本站服务时，应遵守中华人民共和国现行法律法规，遵守社会公德及公序良俗，不得发布违法违规信息，不得侵害他人的合法权益。",
          "对于违反法律法规或社区管理规定的行为，本站有权视情节采取删除内容、限制发言、封禁账号等措施。本站将依法配合有关部门的调查工作，并在法律法规规定的范围内提供相关信息。用户应依法承担因自身行为产生的相应法律责任。"
        ]
      },
      {
        heading: "二、信息管理",
        paragraphs: [
          "本站为社区交流平台。在用户之间的日常交流中，本站不会向其他普通用户公开用户的注册信息及真实身份。",
          "本站开发者和管理员拥有访问平台全部用户数据的权限，包括但不限于注册信息、发帖记录、评论记录及其他系统留存的信息。开发者和管理员有义务并承诺遵守中华人民共和国有关法律法规，仅在履行职责所必需的范围内访问和处理上述数据，不主动将其用于平台运行、维护、安全保障及社区管理以外的任何用途。",
          "请充分了解本站的信息管理机制及其边界，审慎发布个人信息。"
        ]
      }
    ]
  },
  en: {
    title: "User Notice",
    sections: [
      {
        heading: "1. Legal Notice",
        paragraphs: [
          "When using this site, users shall comply with the current laws and regulations of the People's Republic of China, observe public morality and good customs, and shall not publish illegal or harmful information or infringe upon the lawful rights and interests of others.",
          "For conduct that violates laws, regulations, or community rules, this site reserves the right to delete content, restrict posting, ban accounts, or take other measures as appropriate. This site will cooperate with investigations by competent authorities in accordance with the law and provide relevant information within the scope prescribed by laws and regulations. Users shall bear the corresponding legal responsibility for their own actions."
        ]
      },
      {
        heading: "2. Information Management",
        paragraphs: [
          "This site is a community communication platform. In day-to-day communication between users, this site will not disclose users' registration information or real identities to other ordinary users.",
          "The developers and administrators of this site have access to all user data on the platform, including but not limited to registration information, post records, comment records, and other information retained by the system. Developers and administrators are obligated to comply with and commit to following applicable laws and regulations of the People’s Republic of China. They commit to accessing and processing such data only as necessary to perform their duties and to refraining from proactively using such data for any purpose other than platform operation, maintenance, security, and community management.",
          "Please fully understand this site's information management practices and their boundaries, and post personal information with caution."
        ]
      }
    ]
  }
};

export function getUserNotice(lang: Language) {
  return notices[lang];
}
