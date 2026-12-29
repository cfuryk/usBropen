import { useAuth } from "@/hooks/useAuth";
import { USBROPEN_EVENT_ID } from "@/config/usbropen";
import { Button, Card } from 'konsta/react';
import { useNavigate } from 'react-router-dom'
import { Spinner, Chip } from "@/components/ui";
import { USBropenCard } from "@/components/ui/Card";
import { colorMainWhite } from "@/components/layout/css";

export function TeeSheetPage() {
  const navigate = useNavigate();
  const { loading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <Spinner/>
    );
  }

  return (
    <>
      {/* US BROPEN EVENT CARD */}
      <Card
        outline
        onClick={() => navigate(`/events/${USBROPEN_EVENT_ID}`)}
        footer={
          <div className="flex justify-around w-full">
            <Chip label="April 8-11" color={colorMainWhite} />
            <Chip label="6 Rounds" color={colorMainWhite} />
          </div>
        }
      >
        <div
          className="ios:-mx-4 ios:-mt-4 h-32 p-4 flex items-end text-white ios:font-bold bg-cover bg-center material:rounded-xl mb-4 material:text-[22px]"
          style={{
            backgroundImage:
            'url(/images/events/pinehurst.jpg)',
          }}
        >
        </div>
        <img
          src="/images/events/2027_Dark.png"
          alt="US BROPEN 2027"
          className="h-36 w-auto object-contain"
        />
      </Card>
      {/* AD-HOC ROUND AND SCORES */}
      {/*<Card
        outline
        header="Track Your Handicap"
        footer={
        <Button
        rounded
        onClick={() => navigate("/rounds/new")}
        >
          Play Round or Enter Score
        </Button>
        }
      >
            We use handicap index to build the balanced teams for our matches.
            For those that do not have a GHIN (handicap index), the US Bropen
            app enables you to use an electronic scorecard to track your rounds
            leading up to the trip, to get a handicap.
      </Card>*/}
      <USBropenCard
        body="Use the US Bropen app to track your scores and get a handicap index."
        footer={
          <Button
            rounded
            onClick={() => navigate("/rounds/new")}
            >
              Play Single Round
          </Button>
        }
      />
    </>
  );
}
