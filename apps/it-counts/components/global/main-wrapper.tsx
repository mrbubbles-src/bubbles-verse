const MainWrapper = ({ children }: { children: React.ReactNode }) => {
  return (
    <main className="bubbles-frame flex max-w-md flex-1 flex-col gap-(--page-gap) pt-(--page-start) pb-12">
      {children}
    </main>
  );
};

export default MainWrapper;
