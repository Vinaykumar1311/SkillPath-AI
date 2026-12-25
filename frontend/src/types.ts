export type Conversation = {
  id: number;
  thread_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
};

export type Job = {
  title: string;
  company: string;
  location: string;
  employment_type: string;
  description: string;
  apply_link: string;
  source: string;
};

export type Message = {
  id: number;
  role: string;
  content: string;
  citations: string[];
  jobs: Job[];
  created_at: string;
};

export type JobSearchResponse = {
  source: string;
  results: Job[];
  error: string;
  skill: string;
  location: string;
};

export type SavedJob = {
  id: number;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  description: string;
  apply_link: string;
  source: string;
  saved_at: string;
};

export type RoadmapContent = {
  career?: string;
  overview?: string;
  estimated_duration?: string;
  beginner_skills?: string[];
  intermediate_skills?: string[];
  advanced_skills?: string[];
  projects?: string[];
  learning_sequence?: string[];
  caveats?: string[];
  disclaimer?: string;
};

export type Roadmap = {
  id: number;
  career: string;
  current_level: string;
  hours_per_week: number;
  content: RoadmapContent;
  created_at: string;
};

export type DashboardData = {
  conversation_count: number;
  total_questions: number;
  job_search_count: number;
  saved_jobs: number;
  roadmap_count: number;
  recent_conversations: Conversation[];
  recent_searches: {
    id: number;
    skill: string;
    location: string;
    source: string;
    result_count: number;
    created_at: string;
  }[];
  recent_roadmaps: Roadmap[];
  trending_skills: { skill: string; count: number }[];
};
