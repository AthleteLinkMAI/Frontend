import React from "react";

export const CornerWidgets: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3 pointer-events-none">
        {React.Children.map(children, (child) =>
            child ? <div className="pointer-events-auto">{child}</div> : null
        )}
    </div>
);