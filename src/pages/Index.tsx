import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AuthPage from "./AuthPage";

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      navigate("/mode-select");
    }
  }, [user, loading, navigate]);

  if (loading) return null;
  return <AuthPage />;
};

export default Index;
